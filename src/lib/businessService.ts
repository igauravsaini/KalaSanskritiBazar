import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  updateDoc,
} from 'firebase/firestore';
import type {
  BusinessPrivateProfile,
  BusinessPublicProfile,
  BusinessType,
  BusinessVerificationStatus,
} from '../types/marketplace';
import type { CraftCategory } from '../types/catalog';
import { db, handleFirestoreError, OperationType } from './firebase';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  return new Date().toISOString();
}

export function makeSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'workshop'
  );
}

export function deriveSupplierRole(type: BusinessType): 'producer' | 'distributor' | 'both' {
  if (type === 'distributor' || type === 'wholesaler' || type === 'retailer') {
    return 'distributor';
  }
  if (type === 'exporter') return 'both';
  return 'producer';
}

function mapPublicBusiness(id: string, data: Record<string, unknown>): BusinessPublicProfile {
  const vs = (data.publicVerificationSummary ?? {}) as Record<string, unknown>;
  return {
    businessId: id,
    ownerUid: String(data.ownerUid ?? ''),
    businessType: (data.businessType as BusinessType) || 'artisan',
    displayName: String(data.displayName ?? ''),
    slug: String(data.slug ?? id),
    publicDescription: String(data.publicDescription ?? ''),
    logoUrl: typeof data.logoUrl === 'string' && data.logoUrl ? data.logoUrl : undefined,
    publicImages: Array.isArray(data.publicImages)
      ? data.publicImages.filter((u): u is string => typeof u === 'string').slice(0, 6)
      : [],
    categories: Array.isArray(data.categories)
      ? (data.categories as CraftCategory[]).slice(0, 12)
      : [],
    district: String(data.district ?? ''),
    state: String(data.state ?? 'Uttar Pradesh'),
    serviceAreas: Array.isArray(data.serviceAreas)
      ? data.serviceAreas.filter((s): s is string => typeof s === 'string').slice(0, 20)
      : [],
    supplierRole:
      data.supplierRole === 'distributor' || data.supplierRole === 'both'
        ? data.supplierRole
        : 'producer',
    brandsRepresented:
      typeof data.brandsRepresented === 'string' ? data.brandsRepresented : undefined,
    memberCount: typeof data.memberCount === 'number' ? data.memberCount : undefined,
    yearsActive: typeof data.yearsActive === 'number' ? data.yearsActive : undefined,
    productionCapacitySummary:
      typeof data.productionCapacitySummary === 'string'
        ? data.productionCapacitySummary
        : undefined,
    publicVerificationSummary: {
      identityVerified: Boolean(vs.identityVerified),
      businessVerified: Boolean(vs.businessVerified),
      producerVerified: Boolean(vs.producerVerified),
      giRecordChecked: Boolean(vs.giRecordChecked),
      authorisedUserChecked: Boolean(vs.authorisedUserChecked),
      reviewedAt: typeof vs.reviewedAt === 'string' ? vs.reviewedAt : undefined,
      scopeNote: typeof vs.scopeNote === 'string' ? vs.scopeNote : undefined,
    },
    profileStatus: (data.profileStatus as BusinessVerificationStatus) || 'draft',
    reviewReason: typeof data.reviewReason === 'string' ? data.reviewReason : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export interface UpsertBusinessInput {
  businessId?: string;
  ownerUid: string;
  businessType: BusinessType;
  displayName: string;
  publicDescription: string;
  categories: CraftCategory[];
  district: string;
  state: string;
  serviceAreas: string[];
  logoUrl?: string;
  brandsRepresented?: string;
  memberCount?: number;
  yearsActive?: number;
  productionCapacitySummary?: string;
  legalName: string;
  registeredAddress: string;
  representativeName: string;
  phone: string;
  email: string;
  taxRef?: string;
  contactPreference: 'platform_only' | 'phone' | 'email';
  submitForReview: boolean;
}

/**
 * Atomically saves public business profile, restricted private profile, and owner membership.
 * Never sets verification flags to true from the client.
 */
export async function saveBusinessProfile(input: UpsertBusinessInput): Promise<string> {
  const isNew = !input.businessId;
  const businessId =
    input.businessId ||
    `biz-${makeSlug(input.displayName).slice(0, 20)}-${Date.now().toString(36)}`;
  const targetStatus: BusinessVerificationStatus = input.submitForReview ? 'submitted' : 'draft';
  const batch = writeBatch(db);

  const publicData: Record<string, unknown> = {
    businessId,
    ownerUid: input.ownerUid,
    businessType: input.businessType,
    displayName: input.displayName.trim().slice(0, 120),
    slug: makeSlug(input.displayName),
    publicDescription: input.publicDescription.trim().slice(0, 1000),
    publicImages: input.logoUrl ? [input.logoUrl.slice(0, 300)] : [],
    categories: input.categories.slice(0, 12),
    district: input.district.trim().slice(0, 64),
    state: (input.state || 'Uttar Pradesh').trim().slice(0, 64),
    serviceAreas: input.serviceAreas.map((s) => s.trim()).filter(Boolean).slice(0, 20),
    supplierRole: deriveSupplierRole(input.businessType),
    publicVerificationSummary: {
      identityVerified: false,
      businessVerified: false,
      producerVerified: false,
      giRecordChecked: false,
      authorisedUserChecked: false,
    },
    profileStatus: targetStatus,
    updatedAt: serverTimestamp(),
  };
  if (input.logoUrl?.trim()) publicData.logoUrl = input.logoUrl.trim().slice(0, 300);
  if (input.brandsRepresented?.trim()) {
    publicData.brandsRepresented = input.brandsRepresented.trim().slice(0, 240);
  }
  if (typeof input.memberCount === 'number' && Number.isFinite(input.memberCount) && input.memberCount > 0) {
    publicData.memberCount = Math.min(100000, Math.round(input.memberCount));
  }
  if (typeof input.yearsActive === 'number' && Number.isFinite(input.yearsActive) && input.yearsActive >= 0) {
    publicData.yearsActive = Math.min(200, Math.round(input.yearsActive));
  }
  if (input.productionCapacitySummary?.trim()) {
    publicData.productionCapacitySummary = input.productionCapacitySummary.trim().slice(0, 300);
  }

  const privateData: Record<string, unknown> = {
    businessId,
    ownerUid: input.ownerUid,
    legalName: input.legalName.trim().slice(0, 160),
    registeredAddress: input.registeredAddress.trim().slice(0, 400),
    representativeName: input.representativeName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 32),
    email: input.email.trim().slice(0, 180),
    documentRefs: [],
    contactPreference: input.contactPreference,
    updatedAt: serverTimestamp(),
  };
  if (input.taxRef?.trim()) {
    privateData.taxRef = input.taxRef.trim().slice(0, 40);
  }

  try {
    if (isNew) {
      batch.set(doc(db, 'businesses', businessId), {
        ...publicData,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'businessPrivate', businessId), privateData);
      batch.set(doc(db, 'businessMembers', `${businessId}_${input.ownerUid}`), {
        businessId,
        uid: input.ownerUid,
        memberRole: 'owner',
        status: 'active',
        invitedBy: input.ownerUid,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await updateDoc(doc(db, 'businesses', businessId), {
        displayName: publicData.displayName,
        publicDescription: publicData.publicDescription,
        categories: publicData.categories,
        district: publicData.district,
        state: publicData.state,
        serviceAreas: publicData.serviceAreas,
        supplierRole: publicData.supplierRole,
        profileStatus: targetStatus,
        ...(publicData.logoUrl ? { logoUrl: publicData.logoUrl } : {}),
        ...(publicData.brandsRepresented ? { brandsRepresented: publicData.brandsRepresented } : {}),
        ...(publicData.memberCount !== undefined ? { memberCount: publicData.memberCount } : {}),
        ...(publicData.yearsActive !== undefined ? { yearsActive: publicData.yearsActive } : {}),
        ...(publicData.productionCapacitySummary
          ? { productionCapacitySummary: publicData.productionCapacitySummary }
          : {}),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'businessPrivate', businessId), privateData);
    }
    return businessId;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `businesses/${businessId}`);
  }
}

export async function fetchPublicBusiness(businessId: string): Promise<BusinessPublicProfile | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(businessId)) return null;
  try {
    const snap = await getDoc(doc(db, 'businesses', businessId));
    if (!snap.exists()) return null;
    return mapPublicBusiness(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `businesses/${businessId}`);
  }
}

export async function fetchBusinessPrivate(businessId: string): Promise<BusinessPrivateProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'businessPrivate', businessId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      businessId: snap.id,
      ownerUid: String(d.ownerUid ?? ''),
      legalName: String(d.legalName ?? ''),
      registeredAddress: String(d.registeredAddress ?? ''),
      representativeName: String(d.representativeName ?? ''),
      phone: String(d.phone ?? ''),
      email: String(d.email ?? ''),
      taxRef: typeof d.taxRef === 'string' ? d.taxRef : undefined,
      documentRefs: Array.isArray(d.documentRefs) ? (d.documentRefs as string[]) : [],
      contactPreference:
        d.contactPreference === 'phone' || d.contactPreference === 'email'
          ? d.contactPreference
          : 'platform_only',
      verificationNotes: typeof d.verificationNotes === 'string' ? d.verificationNotes : undefined,
      updatedAt: toIso(d.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function fetchBusinessesByOwner(ownerUid: string): Promise<BusinessPublicProfile[]> {
  if (!ownerUid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'businesses'), where('ownerUid', '==', ownerUid), limit(20)),
    );
    return snap.docs.map((d) => mapPublicBusiness(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'businesses');
  }
}

export async function fetchApprovedBusinesses(maxItems = 50): Promise<BusinessPublicProfile[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'businesses'), where('profileStatus', '==', 'approved'), limit(maxItems)),
    );
    return snap.docs.map((d) => mapPublicBusiness(d.id, d.data() as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function fetchAllBusinessesForAdmin(maxItems = 60): Promise<BusinessPublicProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'businesses'), limit(maxItems)));
    return snap.docs.map((d) => mapPublicBusiness(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'businesses');
  }
}
