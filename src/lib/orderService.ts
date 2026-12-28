import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { confirmReservationAtomic, releaseReservationAtomic } from './capacityService';
import { auth, db } from './firebase';
import { buildNotificationDoc } from './marketplaceService';
import {
  ACTIVE_FULFILMENT_STATUSES,
  canTransitionAllocation,
  type WorkflowActorRole,
} from './workflowValidation';
import type { OrderProposalPlan } from '../types/assistant';
import type { AllocationStatus, OrderStatus } from '../types/marketplace';

export interface SavedAllocationSummary {
  id: string;
  orderId: string;
  productId: string;
  producerId: string;
  supplierOwnerUid?: string;
  quantity: number;
  unitPriceInr: number;
  status: AllocationStatus;
  trackingRef?: string;
  buyerUid?: string;
}

export interface SavedOrderSummary {
  id: string;
  requirementId: string;
  status: OrderStatus;
  totalInr: number;
  totalQuantity: number;
  createdAt: string;
  category?: string;
  deliveryCity?: string;
  neededBy?: string;
  rawText?: string;
  batchCode?: string;
  allocations: SavedAllocationSummary[];
}

function makeCleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

const VALID_ALLOC_STATUSES = new Set<string>([
  'pending',
  'accepted',
  'declined',
  'in_production',
  'ready_for_dispatch',
  'dispatched',
  'delivered',
  'released',
  'cancelled',
  'delayed',
  'disputed',
]);

const VALID_ORDER_STATUSES = new Set<string>([
  'proposed',
  'pending_supplier_acceptance',
  'accepted',
  'partially_fulfilled',
  'confirmed',
  'in_production',
  'ready_for_dispatch',
  'dispatched',
  'delivered',
  'cancelled',
]);

function normalizeAllocStatus(value: unknown): AllocationStatus {
  const s = String(value ?? 'pending');
  return VALID_ALLOC_STATUSES.has(s) ? (s as AllocationStatus) : 'pending';
}

function normalizeOrderStatus(value: unknown): OrderStatus {
  const s = String(value ?? 'proposed');
  return VALID_ORDER_STATUSES.has(s) ? (s as OrderStatus) : 'proposed';
}

export async function saveOrderProposalToFirestore(
  plan: OrderProposalPlan,
  ownerId: string,
): Promise<{ orderId: string; requirementId: string }> {
  if (plan.shortfall > 0) {
    throw new Error('Cannot save an order with a shortfall. Reduce quantity or extend the deadline.');
  }
  if (!plan.canPersistToFirestore) {
    throw new Error(
      'This order includes regional directory items not yet stored in the live Firestore seed.',
    );
  }
  if (!ownerId) {
    throw new Error('Please sign in first to save your bulk order proposal.');
  }

  const requirementId = makeCleanId('req');
  const orderId = makeCleanId('ord');
  const batch = writeBatch(db);

  const reqPayload: Record<string, unknown> = {
    rawText: plan.rawText.slice(0, 1000),
    category: plan.category,
    quantity: Math.round(plan.quantity),
    neededBy: plan.neededBy,
    deliveryCity: plan.deliveryCity.slice(0, 100),
    ownerId,
    createdAt: serverTimestamp(),
  };
  if (plan.budgetInr && plan.budgetInr > 0) {
    reqPayload.budgetInr = Math.round(plan.budgetInr);
  }

  batch.set(doc(db, 'requirements', requirementId), reqPayload);

  batch.set(doc(db, 'orders', orderId), {
    requirementId,
    status: 'pending_supplier_acceptance',
    totalInr: Math.round(plan.totalInr),
    totalQuantity: Math.round(plan.allocatedQuantity),
    ownerId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  plan.allocations.forEach((line, idx) => {
    const allocId = `${orderId}-a${idx + 1}`;
    batch.set(doc(db, 'allocations', allocId), {
      orderId,
      productId: line.productId,
      producerId: line.producerId,
      quantity: Math.round(line.quantity),
      unitPriceInr: Math.round(line.unitPriceInr),
      status: 'pending',
      ownerId,
      createdAt: serverTimestamp(),
    });
  });

  await batch.commit();
  return { orderId, requirementId };
}

export async function fetchUserOrders(ownerId: string): Promise<SavedOrderSummary[]> {
  if (!ownerId) return [];

  const [ordersSnap, reqsSnap, allocsSnap, batchesSnap] = await Promise.all([
    getDocs(query(collection(db, 'orders'), where('ownerId', '==', ownerId), limit(50))),
    getDocs(query(collection(db, 'requirements'), where('ownerId', '==', ownerId), limit(50))),
    getDocs(query(collection(db, 'allocations'), where('ownerId', '==', ownerId), limit(100))),
    getDocs(query(collection(db, 'batches'), where('ownerId', '==', ownerId), limit(50))).catch(() => null),
  ]);

  const batchByOrder = new Map<string, string>();
  if (batchesSnap) {
    batchesSnap.forEach((d) => {
      const data = d.data();
      const orderId = String(data.orderId ?? '');
      const code = String(data.code ?? d.id);
      if (orderId && code) batchByOrder.set(orderId, code);
    });
  }

  const reqMap = new Map<string, { category?: string; deliveryCity?: string; neededBy?: string; rawText?: string }>();
  reqsSnap.forEach((d) => {
    const data = d.data();
    reqMap.set(d.id, {
      category: typeof data.category === 'string' ? data.category : undefined,
      deliveryCity: typeof data.deliveryCity === 'string' ? data.deliveryCity : undefined,
      neededBy: typeof data.neededBy === 'string' ? data.neededBy : undefined,
      rawText: typeof data.rawText === 'string' ? data.rawText : undefined,
    });
  });

  const allocsByOrder = new Map<string, SavedAllocationSummary[]>();
  allocsSnap.forEach((d) => {
    const data = d.data();
    const orderId = String(data.orderId ?? '');
    if (!orderId) return;
    const list = allocsByOrder.get(orderId) ?? [];
    list.push({
      id: d.id,
      orderId,
      productId: String(data.productId ?? ''),
      producerId: String(data.producerId ?? ''),
      supplierOwnerUid: typeof data.supplierOwnerUid === 'string' ? data.supplierOwnerUid : undefined,
      quantity: Number(data.quantity ?? 0),
      unitPriceInr: Number(data.unitPriceInr ?? 0),
      status: normalizeAllocStatus(data.status),
      trackingRef: typeof data.trackingRef === 'string' ? data.trackingRef : undefined,
      buyerUid: String(data.ownerId ?? ''),
    });
    allocsByOrder.set(orderId, list);
  });

  const summaries: SavedOrderSummary[] = [];
  ordersSnap.forEach((d) => {
    const data = d.data();
    const requirementId = String(data.requirementId ?? '');
    const reqInfo = reqMap.get(requirementId);
    const createdAtRaw = data.createdAt;
    const createdAt =
      createdAtRaw && typeof createdAtRaw.toDate === 'function'
        ? createdAtRaw.toDate().toISOString()
        : new Date().toISOString();

    summaries.push({
      id: d.id,
      requirementId,
      status: normalizeOrderStatus(data.status),
      totalInr: Number(data.totalInr ?? 0),
      totalQuantity: Number(data.totalQuantity ?? 0),
      createdAt,
      category: reqInfo?.category,
      deliveryCity: reqInfo?.deliveryCity,
      neededBy: reqInfo?.neededBy,
      rawText: reqInfo?.rawText,
      batchCode: batchByOrder.get(d.id),
      allocations: allocsByOrder.get(d.id) ?? [],
    });
  });

  summaries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return summaries;
}

export async function fetchSupplierAllocations(
  supplierOwnerUid: string,
): Promise<SavedAllocationSummary[]> {
  if (!supplierOwnerUid) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'allocations'),
        where('supplierOwnerUid', '==', supplierOwnerUid),
        limit(40),
      ),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        orderId: String(data.orderId ?? ''),
        productId: String(data.productId ?? ''),
        producerId: String(data.producerId ?? ''),
        supplierOwnerUid: String(data.supplierOwnerUid ?? ''),
        quantity: Number(data.quantity ?? 0),
        unitPriceInr: Number(data.unitPriceInr ?? 0),
        status: normalizeAllocStatus(data.status),
        trackingRef: typeof data.trackingRef === 'string' ? data.trackingRef : undefined,
        buyerUid: String(data.ownerId ?? ''),
      };
    });
  } catch {
    return [];
  }
}

/**
 * Supplier accepts or declines an awarded allocation atomically.
 * On accept, confirms the capacity reservation (reserved -> committed).
 * On decline, releases the linked capacity reservation exactly once.
 */
export async function respondToAllocationAtomic(input: {
  allocation: SavedAllocationSummary;
  decision: 'accepted' | 'declined';
  trackingRef?: string;
}): Promise<void> {
  const actorUid = auth.currentUser?.uid || '';
  if (!actorUid) throw new Error('Please sign in first.');

  const allocRef = doc(db, 'allocations', input.allocation.id);
  const resId = `res-${input.allocation.id}`;

  await runTransaction(db, async (tx) => {
    const allocSnap = await tx.get(allocRef);
    if (!allocSnap.exists()) throw new Error('Allocation not found.');
    const cur = allocSnap.data();
    const curStatus = normalizeAllocStatus(cur.status);
    if (!canTransitionAllocation(curStatus, input.decision, 'supplier')) {
      throw new Error(`Allocation cannot transition from ${curStatus} to ${input.decision}.`);
    }
    tx.update(allocRef, {
      status: input.decision,
      updatedAt: serverTimestamp(),
      ...(input.trackingRef?.trim() ? { trackingRef: input.trackingRef.trim().slice(0, 80) } : {}),
    });

    if (cur.ownerId) {
      const notifId = `ntf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      tx.set(
        doc(db, 'notifications', notifId),
        buildNotificationDoc({
          recipientUid: String(cur.ownerId),
          actorUid,
          type: input.decision === 'accepted' ? 'allocation_accepted' : 'allocation_declined',
          titleEn:
            input.decision === 'accepted'
              ? 'Supplier accepted your order allocation'
              : 'Supplier declined an order allocation',
          titleHi:
            input.decision === 'accepted'
              ? 'कारीगर ने आपका ऑर्डर स्वीकार किया'
              : 'कारीगर ने आवंटन अस्वीकार किया',
          bodyEn: `${input.allocation.quantity} pcs (${input.allocation.id}).`,
          bodyHi: `${input.allocation.quantity} नग (${input.allocation.id})।`,
          entityType: 'order',
          entityId: input.allocation.orderId,
        }),
      );
    }
  });

  if (input.decision === 'accepted') {
    await confirmReservationAtomic(resId, actorUid).catch(() => {});
  } else {
    await releaseReservationAtomic(resId, actorUid, 'released').catch(() => {});
  }
}

/**
 * Transitions an allocation through fulfilment milestones strictly checking actor permissions.
 */
export async function updateAllocationStatusAtomic(input: {
  allocation: SavedAllocationSummary;
  nextStatus: AllocationStatus;
  actorRole: WorkflowActorRole;
  trackingRef?: string;
}): Promise<void> {
  const actorUid = auth.currentUser?.uid || '';
  if (!actorUid) throw new Error('Please sign in first.');

  const allocRef = doc(db, 'allocations', input.allocation.id);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(allocRef);
    if (!snap.exists()) throw new Error('Allocation not found.');
    const cur = snap.data();
    const curStatus = normalizeAllocStatus(cur.status);
    if (!canTransitionAllocation(curStatus, input.nextStatus, input.actorRole)) {
      throw new Error(`Invalid transition ${curStatus} → ${input.nextStatus} for ${input.actorRole}.`);
    }
    tx.update(allocRef, {
      status: input.nextStatus,
      updatedAt: serverTimestamp(),
      ...(input.trackingRef?.trim() ? { trackingRef: input.trackingRef.trim().slice(0, 80) } : {}),
    });

    const recipientUid = input.actorRole === 'supplier' ? String(cur.ownerId ?? '') : String(cur.supplierOwnerUid ?? '');
    if (recipientUid && recipientUid !== actorUid) {
      const notifId = `ntf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      tx.set(
        doc(db, 'notifications', notifId),
        buildNotificationDoc({
          recipientUid,
          actorUid,
          type: 'order_status',
          titleEn: `Allocation ${input.nextStatus.replace(/_/g, ' ')}`,
          titleHi: `आवंटन स्थिति: ${input.nextStatus}`,
          bodyEn: `${input.allocation.quantity} pcs (${input.allocation.id}).`,
          bodyHi: `${input.allocation.quantity} नग (${input.allocation.id})।`,
          entityType: 'order',
          entityId: input.allocation.orderId,
        }),
      );
    }
  });
}

/**
 * Allows the buyer to explicitly accept partial fulfilment when at least one supplier
 * accepted and the remaining suppliers declined or released their allocations.
 */
export async function acceptPartialFulfilmentAtomic(order: SavedOrderSummary): Promise<{
  totalQuantity: number;
  totalInr: number;
}> {
  const acceptedAllocs = order.allocations.filter((a) => ACTIVE_FULFILMENT_STATUSES.has(a.status));
  const pendingAllocs = order.allocations.filter((a) => a.status === 'pending');
  if (pendingAllocs.length > 0) {
    throw new Error('Wait for all pending supplier responses before accepting partial fulfilment.');
  }
  if (acceptedAllocs.length === 0) {
    throw new Error('No supplier allocations have been accepted yet.');
  }
  const totalQuantity = acceptedAllocs.reduce((sum, a) => sum + a.quantity, 0);
  const totalInr = acceptedAllocs.reduce((sum, a) => sum + a.quantity * a.unitPriceInr, 0);

  await runTransaction(db, async (tx) => {
    tx.update(doc(db, 'orders', order.id), {
      status: 'partially_fulfilled',
      totalQuantity,
      totalInr,
      updatedAt: serverTimestamp(),
    });
  });

  return { totalQuantity, totalInr };
}

/**
 * Cancels an order and releases every active capacity reservation exactly once.
 */
export async function cancelOrderAtomic(order: SavedOrderSummary): Promise<void> {
  if (order.status === 'confirmed' || order.status === 'cancelled' || order.status === 'delivered') return;
  const actorUid = auth.currentUser?.uid || '';
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', order.id), {
    status: 'cancelled',
    updatedAt: serverTimestamp(),
  });
  for (const alloc of order.allocations) {
    if (alloc.status === 'pending' || alloc.status === 'accepted' || alloc.status === 'delayed') {
      batch.update(doc(db, 'allocations', alloc.id), {
        status: 'released',
        updatedAt: serverTimestamp(),
      });
    }
  }
  await batch.commit();

  for (const alloc of order.allocations) {
    await releaseReservationAtomic(`res-${alloc.id}`, actorUid, 'released').catch(() => {});
  }
}
