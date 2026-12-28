import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { deriveCapacityView, isReservationExpired, type CapacityBreakdown } from './workflowValidation';

export const CAPACITY_STALE_DAYS = 14;

export interface CapacitySnapshot {
  readyStock: number;
  monthlyProductionCapacity: number;
  committedQuantity: number;
  reservedQuantity: number;
  availableReadyStock: number;
  availableProductionCapacity: number;
  availableToPromise: number;
}

/**
 * Deterministic server/client formula for Available-to-Promise (ATP).
 * Prevents sellers from advertising capacity already committed or reserved.
 */
export function computeAvailableToPromise(input: {
  readyStock?: number;
  monthlyProductionCapacity?: number;
  committedQuantity?: number;
  reservedQuantity?: number;
}): number {
  return deriveCapacityView(input).availableToPromise;
}

export function deriveCapacityBreakdown(input: {
  readyStock?: number;
  monthlyProductionCapacity?: number;
  committedQuantity?: number;
  reservedQuantity?: number;
}): CapacityBreakdown {
  return deriveCapacityView(input);
}

/**
 * Returns true if the product's capacity snapshot is older than CAPACITY_STALE_DAYS.
 */
export function isCapacityStale(
  updatedAtIso?: string,
  nowMs: number = Date.now(),
  thresholdDays: number = CAPACITY_STALE_DAYS,
): boolean {
  if (!updatedAtIso) return true;
  const parsed = Date.parse(updatedAtIso);
  if (Number.isNaN(parsed)) return true;
  const ageMs = nowMs - parsed;
  return ageMs > thresholdDays * 86_400_000;
}

export function getCapacityAgeDays(updatedAtIso?: string, nowMs: number = Date.now()): number | null {
  if (!updatedAtIso) return null;
  const parsed = Date.parse(updatedAtIso);
  if (Number.isNaN(parsed)) return null;
  return Math.max(0, Math.floor((nowMs - parsed) / 86_400_000));
}

/**
 * Validates whether a requested quantity can be reserved against live ATP.
 */
export function canReserveCapacity(
  currentAtp: number,
  requestedQty: number,
  moq: number = 1,
  maxOrderQty?: number,
): { ok: boolean; reason?: string } {
  const qty = Math.round(requestedQty);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, reason: 'Quantity must be positive.' };
  }
  if (qty < moq) {
    return { ok: false, reason: `Minimum order quantity is ${moq}.` };
  }
  if (maxOrderQty && maxOrderQty > 0 && qty > maxOrderQty) {
    return { ok: false, reason: `Maximum order quantity is ${maxOrderQty}.` };
  }
  if (qty > currentAtp) {
    return { ok: false, reason: `Only ${currentAtp} units available to promise.` };
  }
  return { ok: true };
}

function makeLedgerId(prefix = 'clg'): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function extractExpiryMs(value: unknown): number | null {
  if (value instanceof Timestamp) return value.toDate().getTime();
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

/**
 * Atomically transitions a 'held' reservation to 'confirmed' when a supplier accepts an allocation,
 * shifting quantity from reservedQuantity -> committedQuantity and appending a capacityLedger entry.
 */
export async function confirmReservationAtomic(
  reservationId: string,
  actorUid: string,
): Promise<'confirmed' | 'already_confirmed' | 'not_found' | 'expired'> {
  const resRef = doc(db, 'capacityReservations', reservationId);
  return runTransaction(db, async (tx) => {
    const resSnap = await tx.get(resRef);
    if (!resSnap.exists()) return 'not_found';

    const resData = resSnap.data();
    const status = String(resData.status ?? '');
    if (status === 'confirmed') return 'already_confirmed';
    if (status === 'released' || status === 'expired') return 'expired';

    const productId = String(resData.productId ?? '');
    const businessId = String(resData.businessId ?? '');
    const orderId = String(resData.orderId ?? '');
    const qty = Math.max(0, Math.round(Number(resData.quantity ?? 0)));
    const expiryMs = extractExpiryMs(resData.expiresAt);
    const expired = expiryMs !== null && isReservationExpired(expiryMs);

    if (expired) {
      if (productId && qty > 0) {
        const prodRef = doc(db, 'products', productId);
        const prodSnap = await tx.get(prodRef);
        if (prodSnap.exists()) {
          const pd = prodSnap.data();
          const readyStock = Number(pd.readyStock ?? pd.available ?? 0);
          const monthly = Number(pd.monthlyProductionCapacity ?? 0);
          const committed = Number(pd.committedQuantity ?? 0);
          const reserved = Number(pd.reservedQuantity ?? 0);
          const nextReserved = Math.max(0, reserved - qty);
          const view = deriveCapacityView({
            readyStock,
            monthlyProductionCapacity: monthly,
            committedQuantity: committed,
            reservedQuantity: nextReserved,
          });
          tx.update(prodRef, {
            reservedQuantity: nextReserved,
            committedQuantity: committed,
            availableToPromise: view.availableToPromise,
            available: view.availableToPromise,
            lastReservationId: reservationId,
            capacityUpdatedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'capacityLedger', makeLedgerId('clg')), {
            productId,
            businessId,
            actorUid,
            eventType: 'expire',
            deltaReserved: nextReserved - reserved,
            deltaCommitted: 0,
            resultingReadyStock: view.readyStock,
            resultingMonthlyCapacity: view.monthlyProductionCapacity,
            resultingReserved: nextReserved,
            resultingCommitted: committed,
            resultingAtp: view.availableToPromise,
            reservationId,
            ...(orderId ? { orderId } : {}),
            note: 'Reservation expired before supplier acceptance.',
            createdAt: serverTimestamp(),
          });
        }
      }
      tx.update(resRef, { status: 'expired', updatedAt: serverTimestamp() });
      return 'expired';
    }

    if (productId && qty > 0) {
      const prodRef = doc(db, 'products', productId);
      const prodSnap = await tx.get(prodRef);
      if (prodSnap.exists()) {
        const pd = prodSnap.data();
        const readyStock = Number(pd.readyStock ?? pd.available ?? 0);
        const monthly = Number(pd.monthlyProductionCapacity ?? 0);
        const committed = Number(pd.committedQuantity ?? 0);
        const reserved = Number(pd.reservedQuantity ?? 0);
        const nextReserved = Math.max(0, reserved - qty);
        const nextCommitted = committed + qty;
        const view = deriveCapacityView({
          readyStock,
          monthlyProductionCapacity: monthly,
          committedQuantity: nextCommitted,
          reservedQuantity: nextReserved,
        });

        tx.update(prodRef, {
          reservedQuantity: nextReserved,
          committedQuantity: nextCommitted,
          availableToPromise: view.availableToPromise,
          available: view.availableToPromise,
          lastReservationId: reservationId,
          capacityUpdatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'capacityLedger', makeLedgerId('clg')), {
          productId,
          businessId,
          actorUid,
          eventType: 'confirm',
          deltaReserved: nextReserved - reserved,
          deltaCommitted: nextCommitted - committed,
          resultingReadyStock: view.readyStock,
          resultingMonthlyCapacity: view.monthlyProductionCapacity,
          resultingReserved: nextReserved,
          resultingCommitted: nextCommitted,
          resultingAtp: view.availableToPromise,
          reservationId,
          ...(orderId ? { orderId } : {}),
          note: 'Supplier accepted allocation; hold moved to committed.',
          createdAt: serverTimestamp(),
        });
      }
    }

    tx.update(resRef, {
      status: 'confirmed',
      updatedAt: serverTimestamp(),
    });
    return 'confirmed';
  });
}

/**
 * Atomically releases an active capacity reservation exactly once.
 * Uses a Firestore transaction bound via lastReservationId so duplicate cancel/decline calls are safe/idempotent.
 */
export async function releaseReservationAtomic(
  reservationId: string,
  actorUid?: string,
  targetStatus: 'released' | 'expired' = 'released',
): Promise<'released' | 'already_released'> {
  const resRef = doc(db, 'capacityReservations', reservationId);
  return runTransaction(db, async (tx) => {
    const resSnap = await tx.get(resRef);
    if (!resSnap.exists()) {
      return 'already_released';
    }
    const resData = resSnap.data();
    const status = String(resData.status ?? '');
    if (status === 'released' || status === 'expired') {
      return 'already_released';
    }

    const productId = String(resData.productId ?? '');
    const businessId = String(resData.businessId ?? '');
    const orderId = String(resData.orderId ?? '');
    const qty = Math.max(0, Math.round(Number(resData.quantity ?? 0)));

    if (productId && qty > 0) {
      const prodRef = doc(db, 'products', productId);
      const prodSnap = await tx.get(prodRef);
      if (prodSnap.exists()) {
        const pd = prodSnap.data();
        const readyStock = Number(pd.readyStock ?? pd.available ?? 0);
        const monthly = Number(pd.monthlyProductionCapacity ?? 0);
        const committed = Number(pd.committedQuantity ?? 0);
        const reserved = Number(pd.reservedQuantity ?? 0);

        const nextReserved = status === 'held' ? Math.max(0, reserved - qty) : reserved;
        const nextCommitted = status === 'confirmed' ? Math.max(0, committed - qty) : committed;
        const view = deriveCapacityView({
          readyStock,
          monthlyProductionCapacity: monthly,
          committedQuantity: nextCommitted,
          reservedQuantity: nextReserved,
        });

        tx.update(prodRef, {
          reservedQuantity: nextReserved,
          committedQuantity: nextCommitted,
          availableToPromise: view.availableToPromise,
          available: view.availableToPromise,
          lastReservationId: reservationId,
          capacityUpdatedAt: serverTimestamp(),
        });

        if (actorUid) {
          tx.set(doc(db, 'capacityLedger', makeLedgerId('clg')), {
            productId,
            businessId,
            actorUid,
            eventType: targetStatus === 'expired' ? 'expire' : 'release',
            deltaReserved: nextReserved - reserved,
            deltaCommitted: nextCommitted - committed,
            resultingReadyStock: view.readyStock,
            resultingMonthlyCapacity: view.monthlyProductionCapacity,
            resultingReserved: nextReserved,
            resultingCommitted: nextCommitted,
            resultingAtp: view.availableToPromise,
            reservationId,
            ...(orderId ? { orderId } : {}),
            note: targetStatus === 'expired' ? 'Expired hold released.' : 'Reservation released.',
            createdAt: serverTimestamp(),
          });
        }
      }
    }

    tx.update(resRef, {
      status: targetStatus,
      updatedAt: serverTimestamp(),
    });
    return 'released';
  });
}

/**
 * Best-effort expiry cleanup for stale held reservations visible to the caller on a product.
 * Called before reservation-sensitive operations when permitted by Firestore rules.
 */
export async function expireStaleReservationsForProduct(
  productId: string,
  actorUid: string,
): Promise<number> {
  if (!productId || !actorUid) return 0;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'capacityReservations'),
        where('productId', '==', productId),
        where('status', '==', 'held'),
        limit(20),
      ),
    );
    let expiredCount = 0;
    for (const d of snap.docs) {
      const expiryMs = extractExpiryMs(d.data().expiresAt);
      if (expiryMs !== null && isReservationExpired(expiryMs)) {
        const result = await releaseReservationAtomic(d.id, actorUid, 'expired').catch(() => 'already_released');
        if (result === 'released') expiredCount += 1;
      }
    }
    return expiredCount;
  } catch {
    return 0;
  }
}
