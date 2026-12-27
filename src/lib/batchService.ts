import QRCode from 'qrcode';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import type { SavedOrderSummary } from './orderService';
import type { CraftCategory } from '../types/catalog';

const CORE_CATEGORIES = new Set<string>([
  'brass',
  'glass',
  'wood',
  'perfume',
  'pottery',
  'textile',
]);

const CORE_DISTRICTS = new Set<string>([
  'Moradabad',
  'Firozabad',
  'Saharanpur',
  'Kannauj',
  'Jaipur',
  'Varanasi',
  'Lucknow',
  'Khurja',
]);

export interface BatchRecord {
  code: string;
  orderId: string;
  category: string;
  district: string;
  verification: 'Not Yet Verified';
  createdAt: string;
  ownerId: string;
}

export function makeBatchCode(category?: string): string {
  const prefix = (category || 'KSB').slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X');
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4).padEnd(4, '0');
  return `KSB-${prefix}-${stamp}${rand}`;
}

export function getBatchUrl(code: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/p/${encodeURIComponent(code)}`;
  }
  return `/p/${encodeURIComponent(code)}`;
}

export async function generateBatchQrDataUrl(code: string): Promise<string> {
  const url = getBatchUrl(code);
  return QRCode.toDataURL(url, {
    width: 280,
    margin: 2,
    color: {
      dark: '#1E2852',
      light: '#FAF7F1',
    },
    errorCorrectionLevel: 'M',
  });
}

/**
 * Transitions a proposed order and its pending allocations to accepted.
 */
export async function acceptOrderAllocations(
  order: SavedOrderSummary,
): Promise<void> {
  if (order.status !== 'proposed') return;
  const batch = writeBatch(db);

  batch.update(doc(db, 'orders', order.id), {
    status: 'accepted',
    updatedAt: serverTimestamp(),
  });

  for (const alloc of order.allocations) {
    if (alloc.status === 'pending') {
      batch.update(doc(db, 'allocations', alloc.id), {
        status: 'accepted',
      });
    }
  }

  await batch.commit();
}

/**
 * Transitions an accepted order to confirmed AND atomically creates a verifiable Batch QR record.
 * Mirrors firestore.rules requirement: getAfter(orders/{orderId}).data.status == 'confirmed'.
 */
export async function confirmOrderAndCreateBatch(
  order: SavedOrderSummary,
  ownerId: string,
  primaryDistrict?: string,
): Promise<string> {
  if (!ownerId) {
    throw new Error('Please sign in first.');
  }
  if (order.status !== 'accepted') {
    throw new Error('Order must be accepted by workshops before confirming.');
  }

  const batchCode = makeBatchCode(order.category);
  const category: CraftCategory =
    order.category && CORE_CATEGORIES.has(order.category)
      ? (order.category as CraftCategory)
      : 'brass';
  const district =
    primaryDistrict && CORE_DISTRICTS.has(primaryDistrict)
      ? primaryDistrict
      : 'Moradabad';

  const batch = writeBatch(db);

  batch.update(doc(db, 'orders', order.id), {
    status: 'confirmed',
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'batches', batchCode), {
    orderId: order.id,
    code: batchCode,
    category,
    district,
    verification: 'Not Yet Verified',
    ownerId,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return batchCode;
}

/**
 * Public single-document fetch for /p/:code batch QR verification view.
 */
export async function fetchBatchRecord(code: string): Promise<BatchRecord | null> {
  const cleanCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{6,64}$/.test(cleanCode)) {
    return null;
  }

  const snap = await getDoc(doc(db, 'batches', cleanCode));
  if (!snap.exists()) return null;

  const data = snap.data();
  const createdAtRaw = data.createdAt;
  const createdAt =
    createdAtRaw && typeof createdAtRaw.toDate === 'function'
      ? createdAtRaw.toDate().toISOString()
      : new Date().toISOString();

  return {
    code: String(data.code ?? cleanCode),
    orderId: String(data.orderId ?? ''),
    category: String(data.category ?? 'brass'),
    district: String(data.district ?? 'Moradabad'),
    verification: 'Not Yet Verified',
    createdAt,
    ownerId: String(data.ownerId ?? ''),
  };
}
