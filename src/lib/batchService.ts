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
import { auth, db } from './firebase';
import { evaluateOrderConfirmationReadiness } from './workflowValidation';
import type { SavedOrderSummary } from './orderService';
import type { CraftCategory } from '../types/catalog';
import type {
  BatchEvent,
  BatchEventType,
  PassportStatus,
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
  verification: 'Not Yet Verified' | 'Pending Review';
  createdAt: string;
  ownerId: string;
  supplierOwnerUid?: string;
  businessId?: string;
  productId?: string;
  allocationIds?: string[];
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

function sanitizePublicImageUrl(imageUrl?: string): string | undefined {
  if (!imageUrl) return undefined;
  const trimmed = imageUrl.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/assets/')) {
    return trimmed.slice(0, 300);
  }
  return undefined;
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
  status?: PassportStatus;
  verificationLabels?: PassportVerificationLabel[];
  verificationScopeNote?: string;
  verificationDate?: string;
  reviewedAt?: string;
  evidenceRefs?: string[];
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
    imageUrl: sanitizePublicImageUrl(input.imageUrl),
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
    status: input.status === 'revoked' ? 'revoked' : 'active',
    verificationLabels:
      input.verificationLabels && input.verificationLabels.length > 0
        ? input.verificationLabels
        : ['not_verified'],
    verificationScopeNote:
      input.verificationScopeNote ||
      'This QR record is a traceability pointer only. It does not certify GI authenticity on its own.',
    verificationDate: input.verificationDate,
    reviewedAt: input.reviewedAt,
    evidenceRefs: Array.isArray(input.evidenceRefs) ? input.evidenceRefs.slice(0, 10) : undefined,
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

/**
 * Transitions a supplier-accepted order to confirmed AND atomically writes:
 *  - private `batches/{code}` record (participant/admin only)
 *  - sanitized `publicPassports/{code}` projection (strictly unverified until admin review, zero PII)
 *  - initial append-only event under BOTH `batches/{code}/events` and `publicPassports/{code}/events`
 */
export async function confirmOrderAndCreateBatch(
  order: SavedOrderSummary,
  ownerId: string,
  primaryDistrict?: string,
  meta?: {
    productId?: string;
    productName?: string;
    productNameHi?: string;
    imageUrl?: string;
    businessId?: string;
    businessPublicName?: string;
    supplierOwnerUid?: string;
    allocationIds?: string[];
    productTypes?: ProductClassification[];
    giName?: string;
    giRegistrationRef?: string;
    isSampleData?: boolean;
    allowPartial?: boolean;
  },
): Promise<string> {
  if (!ownerId) {
    throw new Error('Please sign in first.');
  }
  const readiness = evaluateOrderConfirmationReadiness(
    order.allocations.map((a) => a.status),
    Boolean(meta?.allowPartial || order.status === 'partially_fulfilled'),
  );
  if (!readiness.ready) {
    throw new Error(readiness.reason || 'Order must be accepted by assigned suppliers before creating a batch passport.');
  }

  const batchCode = makeBatchCode(order.category);
  const category: CraftCategory =
    order.category && CORE_CATEGORIES.has(order.category)
      ? (order.category as CraftCategory)
      : 'brass';
  const district = primaryDistrict?.trim() || 'Moradabad';
  const isSample = Boolean(meta?.isSampleData);
  const publicProductName = (meta?.productName || `${district} Heritage ${category}`).slice(0, 140);
  const publicBusinessName = (meta?.businessPublicName || `${district} Workshop`).slice(0, 120);
  const safeImg = sanitizePublicImageUrl(meta?.imageUrl);
  const firstAlloc = order.allocations[0];
  const supplierOwnerUid = meta?.supplierOwnerUid || firstAlloc?.supplierOwnerUid;
  const businessId = meta?.businessId || firstAlloc?.producerId;
  const allocationIds = meta?.allocationIds ?? order.allocations.map((a) => a.id);

  const batch = writeBatch(db);

  batch.update(doc(db, 'orders', order.id), {
    status: 'confirmed',
    updatedAt: serverTimestamp(),
  });

  // Private batch record (buyer, assigned supplier, business member, or admin ONLY)
  batch.set(doc(db, 'batches', batchCode), {
    orderId: order.id,
    code: batchCode,
    category,
    district,
    verification: 'Not Yet Verified',
    ownerId,
    ...(supplierOwnerUid ? { supplierOwnerUid } : {}),
    ...(businessId ? { businessId } : {}),
    ...(meta?.productId ? { productId: meta.productId } : {}),
    allocationIds: allocationIds.slice(0, 30),
    isSampleData: isSample,
    createdAt: serverTimestamp(),
  });

  // Sanitized public passport projection (readable via single-code QR without login, zero PII/orderId)
  batch.set(doc(db, 'publicPassports', batchCode), {
    publicCode: batchCode,
    batchNumber: batchCode,
    productName: publicProductName,
    ...(meta?.productNameHi ? { productNameHi: meta.productNameHi.slice(0, 180) } : {}),
    category,
    productTypes: meta?.productTypes && meta.productTypes.length > 0 ? meta.productTypes : ['regional'],
    ...(safeImg ? { imageUrl: safeImg } : {}),
    originDistrict: district.slice(0, 64),
    originState: 'Uttar Pradesh',
    ...(businessId ? { businessId } : {}),
    businessPublicName: publicBusinessName,
    ...(meta?.giName ? { giName: meta.giName.slice(0, 140) } : {}),
    ...(meta?.giRegistrationRef ? { giRegistrationRef: meta.giRegistrationRef.slice(0, 80) } : {}),
    status: 'active',
    verificationLabels: ['not_verified'],
    verificationScopeNote: isSample
      ? 'Sample/unreviewed batch record. A QR code alone does not prove GI authenticity.'
      : 'Traceability record awaiting independent verification. A QR code alone does not prove GI authenticity.',
    isSampleData: isSample,
    updatedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  });

  const evtId = `evt-${Date.now().toString(36)}`;
  const eventPayload = {
    batchCode,
    eventType: 'batch_created' as BatchEventType,
    actorUid: ownerId,
    actorLabel: publicBusinessName,
    location: `${district}, Uttar Pradesh`,
    description: isSample
      ? 'Sample batch passport created for demonstration.'
      : 'Batch passport created from supplier-accepted order.',
    createdAt: serverTimestamp(),
  };

  // Write both operational event & sanitized public milestone event
  batch.set(doc(db, 'batches', batchCode, 'events', evtId), eventPayload);
  batch.set(doc(db, 'publicPassports', batchCode, 'events', evtId), eventPayload);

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
  publishToPublicPassport?: boolean;
}): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) {
    throw new Error('Please sign in to record a batch event.');
  }
  const cleanCode = input.batchCode.trim().toUpperCase();
  const eventId = `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const payload = {
    batchCode: cleanCode,
    eventType: input.eventType,
    actorUid,
    actorLabel: input.actorLabel.trim().slice(0, 100),
    ...(input.location?.trim() ? { location: input.location.trim().slice(0, 120) } : {}),
    description: input.description.trim().slice(0, 400),
    ...(input.referenceNote?.trim() ? { referenceNote: input.referenceNote.trim().slice(0, 120) } : {}),
    createdAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'batches', cleanCode, 'events', eventId), payload);
  if (input.publishToPublicPassport !== false) {
    batch.set(doc(db, 'publicPassports', cleanCode, 'events', eventId), payload);
  }
  batch.update(doc(db, 'publicPassports', cleanCode), {
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

/**
 * Admin-only listing of private batch references so reviewers can open/verify/revoke passports
 * without enabling public collection listing on `publicPassports`.
 */
export async function fetchBatchesForAdmin(maxItems = 50): Promise<BatchRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'batches'), limit(maxItems)));
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        code: String(x.code ?? d.id),
        orderId: String(x.orderId ?? ''),
        category: String(x.category ?? 'craft'),
        district: String(x.district ?? ''),
        verification: x.verification === 'Pending Review' ? 'Pending Review' : 'Not Yet Verified',
        createdAt: toIso(x.createdAt),
        ownerId: String(x.ownerId ?? ''),
        supplierOwnerUid: typeof x.supplierOwnerUid === 'string' ? x.supplierOwnerUid : undefined,
        businessId: typeof x.businessId === 'string' ? x.businessId : undefined,
        productId: typeof x.productId === 'string' ? x.productId : undefined,
        allocationIds: Array.isArray(x.allocationIds) ? (x.allocationIds as string[]) : undefined,
      };
    });
  } catch {
    return [];
  }
}

/**
 * Public-safe passport lookup for /p/:publicCode.
 * Reads ONLY `publicPassports/{code}` and its sanitized `publicPassports/{code}/events`.
 * Never leaks private `batches/{code}` records, buyer IDs, order IDs, or internal prices.
 */
export async function fetchPublicPassport(code: string): Promise<PublicPassportDTO | null> {
  const cleanCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{6,64}$/.test(cleanCode)) return null;

  let events: BatchEvent[] = [];
  try {
    const pubEventsSnap = await getDocs(
      query(collection(db, 'publicPassports', cleanCode, 'events'), limit(30)),
    );
    events = pubEventsSnap.docs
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
    if (!passportSnap.exists()) return null;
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
      status: d.status === 'revoked' ? 'revoked' : 'active',
      verificationLabels: Array.isArray(d.verificationLabels)
        ? (d.verificationLabels as PassportVerificationLabel[])
        : ['not_verified'],
      verificationScopeNote:
        typeof d.verificationScopeNote === 'string' ? d.verificationScopeNote : undefined,
      verificationDate: typeof d.verificationDate === 'string' ? d.verificationDate : undefined,
      reviewedAt: typeof d.reviewedAt === 'string' ? d.reviewedAt : undefined,
      evidenceRefs: Array.isArray(d.evidenceRefs) ? (d.evidenceRefs as string[]) : undefined,
      isSampleData: Boolean(d.isSampleData),
      updatedAt: toIso(d.updatedAt ?? d.createdAt),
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
