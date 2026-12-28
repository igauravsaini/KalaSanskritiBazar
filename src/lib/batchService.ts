import QRCode from 'qrcode';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import type { SavedOrderSummary } from './orderService';
import type { CraftCategory } from '../types/catalog';
import type {
  BatchEvent,
  BatchEventType,
  PassportVerificationLabel,
  ProductClassification,
  PublicPassportDTO,
} from '../types/marketplace';

const CORE_CATEGORIES = new Set<string>([
  'brass',
  'glass',
  'wood',
  'perfume',
  'pottery',
  'textile',
  'metal',
  'stone',
  'food',
  'music',
  'leather',
  'craft',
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

/**
 * Generates a cryptographically strong, non-guessable public passport code.
 */
export function makeBatchCode(category?: string): string {
  const prefix = (category || 'KSB').slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X');
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = '';
  for (const b of bytes) token += alphabet[b % alphabet.length];
  const tail = Date.now().toString(36).toUpperCase().slice(-4);
  return `KSB-${prefix}-${tail}${token}`;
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
 * Explicitly selects ONLY public-safe fields for /p/:publicCode QR scans.
 * Drops buyerUid, ownerId, sellerUid, orderId, quoteId, phone, email, address, and internal notes.
 */
export function toPublicPassportDTO(input: {
  publicCode: string;
  batchNumber?: string;
  productName: string;
  productNameHi?: string;
  category: CraftCategory;
  productTypes?: ProductClassification[];
  imageUrl?: string;
  originDistrict: string;
  originState?: string;
  productionLocation?: string;
  businessId?: string;
  businessPublicName: string;
  story?: string;
  giName?: string;
  giRegistrationRef?: string;
  registeredProprietor?: string;
  authorisedUserLabel?: string;
  verificationLabels?: PassportVerificationLabel[];
  verificationScopeNote?: string;
  isSampleData?: boolean;
  updatedAt?: string;
  events?: BatchEvent[];
}): PublicPassportDTO {
  return {
    publicCode: input.publicCode,
    batchNumber: input.batchNumber || input.publicCode,
    productName: input.productName,
    productNameHi: input.productNameHi,
    category: input.category,
    productTypes: input.productTypes && input.productTypes.length > 0 ? input.productTypes : ['regional'],
    imageUrl: input.imageUrl && /^https?:\/\//i.test(input.imageUrl) || (input.imageUrl || '').startsWith('/src/')
      ? input.imageUrl
      : undefined,
    originDistrict: input.originDistrict,
    originState: input.originState || 'Uttar Pradesh',
    productionLocation: input.productionLocation,
    businessId: input.businessId,
    businessPublicName: input.businessPublicName,
    story: input.story,
    giName: input.giName,
    giRegistrationRef: input.giRegistrationRef,
    registeredProprietor: input.registeredProprietor,
    authorisedUserLabel: input.authorisedUserLabel,
    verificationLabels:
      input.verificationLabels && input.verificationLabels.length > 0
        ? input.verificationLabels
        : ['not_verified'],
    verificationScopeNote:
      input.verificationScopeNote ||
      'This QR record is a traceability pointer only. It does not certify GI authenticity on its own.',
    isSampleData: Boolean(input.isSampleData),
    updatedAt: input.updatedAt || new Date().toISOString(),
    events: input.events || [],
  };
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  return new Date().toISOString();
}

export async function acceptOrderAllocations(order: SavedOrderSummary): Promise<void> {
  if (order.status !== 'proposed') return;
  const batch = writeBatch(db);
  batch.update(doc(db, 'orders', order.id), {
    status: 'accepted',
    updatedAt: serverTimestamp(),
  });
  for (const alloc of order.allocations) {
    if (alloc.status === 'pending') {
      batch.update(doc(db, 'allocations', alloc.id), { status: 'accepted' });
    }
  }
  await batch.commit();
}

/**
 * Transitions an accepted order to confirmed AND atomically writes:
 *  - private `batches/{code}` record (with orderId/ownerId)
 *  - sanitized `publicPassports/{code}` projection (zero PII / orderId / buyerUid)
 *  - initial append-only event under `batches/{code}/events`
 */
export async function confirmOrderAndCreateBatch(
  order: SavedOrderSummary,
  ownerId: string,
  primaryDistrict?: string,
  meta?: {
    productName?: string;
    productNameHi?: string;
    businessId?: string;
    businessPublicName?: string;
    productTypes?: ProductClassification[];
  },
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
  const district = primaryDistrict?.trim() || 'Moradabad';

  const batch = writeBatch(db);

  batch.update(doc(db, 'orders', order.id), {
    status: 'confirmed',
    updatedAt: serverTimestamp(),
  });

  // Private batch record (owner/admin only)
  batch.set(doc(db, 'batches', batchCode), {
    orderId: order.id,
    code: batchCode,
    category,
    district,
    verification: 'Not Yet Verified',
    ownerId,
    createdAt: serverTimestamp(),
  });

  // Sanitized public passport projection (readable via QR without login, zero PII/orderId)
  batch.set(doc(db, 'publicPassports', batchCode), {
    publicCode: batchCode,
    batchNumber: batchCode,
    productName: (meta?.productName || `${district} Heritage ${category}`).slice(0, 140),
    ...(meta?.productNameHi ? { productNameHi: meta.productNameHi.slice(0, 180) } : {}),
    category,
    productTypes: meta?.productTypes && meta.productTypes.length > 0 ? meta.productTypes : ['regional'],
    originDistrict: district.slice(0, 64),
    originState: 'Uttar Pradesh',
    ...(meta?.businessId ? { businessId: meta.businessId } : {}),
    businessPublicName: (meta?.businessPublicName || `${district} Workshop`).slice(0, 120),
    verificationLabels: ['not_verified'],
    verificationScopeNote:
      'Sample/unreviewed batch record. A QR code alone does not prove GI authenticity.',
    isSampleData: true,
    updatedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  });

  // Append-only initial lifecycle event
  batch.set(doc(db, 'batches', batchCode, 'events', `evt-${Date.now().toString(36)}`), {
    batchCode,
    eventType: 'batch_created' as BatchEventType,
    actorLabel: (meta?.businessPublicName || `${district} Workshop`).slice(0, 100),
    location: `${district}, Uttar Pradesh`,
    description: 'Batch passport created upon order confirmation.',
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return batchCode;
}

export async function appendBatchEvent(input: {
  batchCode: string;
  eventType: BatchEventType;
  actorLabel: string;
  location?: string;
  description: string;
  referenceNote?: string;
}): Promise<void> {
  const eventId = `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);
  batch.set(doc(db, 'batches', input.batchCode, 'events', eventId), {
    batchCode: input.batchCode,
    eventType: input.eventType,
    actorLabel: input.actorLabel.trim().slice(0, 100),
    ...(input.location?.trim() ? { location: input.location.trim().slice(0, 120) } : {}),
    description: input.description.trim().slice(0, 400),
    ...(input.referenceNote?.trim() ? { referenceNote: input.referenceNote.trim().slice(0, 120) } : {}),
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'publicPassports', input.batchCode), {
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

/**
 * Public-safe passport lookup for /p/:publicCode.
 * Prefers `publicPassports/{code}` (zero PII / orderId). Falls back safely to a sanitized
 * view of legacy `batches/{code}` if the record predates the projection split.
 */
export async function fetchPublicPassport(code: string): Promise<PublicPassportDTO | null> {
  const cleanCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{6,64}$/.test(cleanCode)) return null;

  let events: BatchEvent[] = [];
  try {
    const eventsSnap = await getDocs(
      query(collection(db, 'batches', cleanCode, 'events'), limit(30)),
    );
    events = eventsSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          batchCode: String(x.batchCode ?? cleanCode),
          eventType: (x.eventType as BatchEventType) || 'batch_created',
          actorLabel: String(x.actorLabel ?? 'Workshop'),
          location: typeof x.location === 'string' ? x.location : undefined,
          description: String(x.description ?? ''),
          referenceNote: typeof x.referenceNote === 'string' ? x.referenceNote : undefined,
          createdAt: toIso(x.createdAt),
        };
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch {
    events = [];
  }

  try {
    const passportSnap = await getDoc(doc(db, 'publicPassports', cleanCode));
    if (passportSnap.exists()) {
      const d = passportSnap.data();
      return toPublicPassportDTO({
        publicCode: String(d.publicCode ?? cleanCode),
        batchNumber: String(d.batchNumber ?? cleanCode),
        productName: String(d.productName ?? 'Heritage Craft Batch'),
        productNameHi: typeof d.productNameHi === 'string' ? d.productNameHi : undefined,
        category: (d.category as CraftCategory) || 'craft',
        productTypes: Array.isArray(d.productTypes) ? (d.productTypes as ProductClassification[]) : ['regional'],
        imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
        originDistrict: String(d.originDistrict ?? 'Moradabad'),
        originState: String(d.originState ?? 'Uttar Pradesh'),
        productionLocation: typeof d.productionLocation === 'string' ? d.productionLocation : undefined,
        businessId: typeof d.businessId === 'string' ? d.businessId : undefined,
        businessPublicName: String(d.businessPublicName ?? 'Registered Cluster Workshop'),
        story: typeof d.story === 'string' ? d.story : undefined,
        giName: typeof d.giName === 'string' ? d.giName : undefined,
        giRegistrationRef: typeof d.giRegistrationRef === 'string' ? d.giRegistrationRef : undefined,
        registeredProprietor: typeof d.registeredProprietor === 'string' ? d.registeredProprietor : undefined,
        authorisedUserLabel: typeof d.authorisedUserLabel === 'string' ? d.authorisedUserLabel : undefined,
        verificationLabels: Array.isArray(d.verificationLabels)
          ? (d.verificationLabels as PassportVerificationLabel[])
          : ['not_verified'],
        verificationScopeNote:
          typeof d.verificationScopeNote === 'string' ? d.verificationScopeNote : undefined,
        isSampleData: Boolean(d.isSampleData),
        updatedAt: toIso(d.updatedAt ?? d.createdAt),
        events,
      });
    }
  } catch {
    // fallback below
  }

  // Legacy read fallback (explicitly strips orderId & ownerId!)
  try {
    const legacySnap = await getDoc(doc(db, 'batches', cleanCode));
    if (!legacySnap.exists()) return null;
    const d = legacySnap.data();
    const district = String(d.district ?? 'Moradabad');
    const category = (d.category as CraftCategory) || 'brass';
    return toPublicPassportDTO({
      publicCode: String(d.code ?? cleanCode),
      productName: `${district} ${category} batch`,
      category,
      originDistrict: district,
      businessPublicName: `${district} Sample Workshop`,
      verificationLabels: ['not_verified'],
      isSampleData: true,
      updatedAt: toIso(d.createdAt),
      events,
    });
  } catch {
    return null;
  }
}

export async function fetchBatchRecord(code: string): Promise<BatchRecord | null> {
  const passport = await fetchPublicPassport(code);
  if (!passport) return null;
  return {
    code: passport.publicCode,
    orderId: '',
    category: passport.category,
    district: passport.originDistrict,
    verification: 'Not Yet Verified',
    createdAt: passport.updatedAt,
    ownerId: '',
  };
}
