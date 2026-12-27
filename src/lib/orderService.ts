import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import type { OrderProposalPlan } from '../types/assistant';

export interface SavedOrderSummary {
  id: string;
  requirementId: string;
  status: 'proposed' | 'accepted' | 'confirmed' | 'cancelled';
  totalInr: number;
  totalQuantity: number;
  createdAt: string;
  category?: string;
  deliveryCity?: string;
  neededBy?: string;
  rawText?: string;
  batchCode?: string;
  allocations: {
    id: string;
    productId: string;
    producerId: string;
    quantity: number;
    unitPriceInr: number;
    status: 'pending' | 'accepted' | 'declined' | 'released';
  }[];
}

function makeCleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

/**
 * Atomically saves a validated, zero-shortfall bulk order proposal to Firestore.
 * Requires a signed-in user and core Firestore-seeded products/producers.
 */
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
    status: 'proposed',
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
    getDocs(query(collection(db, 'orders'), where('ownerId', '==', ownerId))),
    getDocs(query(collection(db, 'requirements'), where('ownerId', '==', ownerId))),
    getDocs(query(collection(db, 'allocations'), where('ownerId', '==', ownerId))),
    getDocs(query(collection(db, 'batches'), where('ownerId', '==', ownerId))).catch(() => null),
  ]);

  const batchByOrder = new Map<string, string>();
  if (batchesSnap) {
    batchesSnap.forEach((d) => {
      const data = d.data();
      const orderId = String(data.orderId ?? '');
      const code = String(data.code ?? d.id);
      if (orderId && code) {
        batchByOrder.set(orderId, code);
      }
    });
  }

  const reqMap = new Map<
    string,
    { category?: string; deliveryCity?: string; neededBy?: string; rawText?: string }
  >();
  reqsSnap.forEach((d) => {
    const data = d.data();
    reqMap.set(d.id, {
      category: typeof data.category === 'string' ? data.category : undefined,
      deliveryCity: typeof data.deliveryCity === 'string' ? data.deliveryCity : undefined,
      neededBy: typeof data.neededBy === 'string' ? data.neededBy : undefined,
      rawText: typeof data.rawText === 'string' ? data.rawText : undefined,
    });
  });

  const allocsByOrder = new Map<string, SavedOrderSummary['allocations']>();
  allocsSnap.forEach((d) => {
    const data = d.data();
    const orderId = String(data.orderId ?? '');
    if (!orderId) return;
    const list = allocsByOrder.get(orderId) ?? [];
    list.push({
      id: d.id,
      productId: String(data.productId ?? ''),
      producerId: String(data.producerId ?? ''),
      quantity: Number(data.quantity ?? 0),
      unitPriceInr: Number(data.unitPriceInr ?? 0),
      status:
        data.status === 'accepted' || data.status === 'declined' || data.status === 'released'
          ? data.status
          : 'pending',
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
      status:
        data.status === 'accepted' || data.status === 'confirmed' || data.status === 'cancelled'
          ? data.status
          : 'proposed',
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
