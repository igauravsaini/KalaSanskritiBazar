import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export const CAPACITY_STALE_DAYS = 14;

export interface CapacitySnapshot {
  readyStock: number;
  monthlyProductionCapacity: number;
  committedQuantity: number;
  reservedQuantity: number;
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
  const ready = Math.max(0, Math.round(input.readyStock ?? 0));
  const monthly = Math.max(0, Math.round(input.monthlyProductionCapacity ?? 0));
  const committed = Math.max(0, Math.round(input.committedQuantity ?? 0));
  const reserved = Math.max(0, Math.round(input.reservedQuantity ?? 0));
  return Math.max(0, ready + monthly - committed - reserved);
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

/**
 * Atomically releases an active capacity reservation exactly once.
 * Uses a Firestore transaction so duplicate cancel/decline calls are safe/idempotent.
 */
export async function releaseReservationAtomic(reservationId: string): Promise<'released' | 'already_released'> {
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
        const nextAtp = computeAvailableToPromise({
          readyStock,
          monthlyProductionCapacity: monthly,
          committedQuantity: nextCommitted,
          reservedQuantity: nextReserved,
        });

        tx.update(prodRef, {
          reservedQuantity: nextReserved,
          committedQuantity: nextCommitted,
          availableToPromise: nextAtp,
          available: nextAtp,
          capacityUpdatedAt: serverTimestamp(),
        });
      }
    }

    tx.update(resRef, {
      status: 'released',
      updatedAt: serverTimestamp(),
    });
    return 'released';
  });
}
