import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { CraftCategory } from '../types/catalog';
import type {
  AccountCapability,
  BusinessPost,
  BusinessPostStatus,
  BusinessPostType,
} from '../types/marketplace';

export const PRODUCER_CAPABILITIES: readonly AccountCapability[] = [
  'artisan',
  'manufacturer',
  'wholesaler',
  'distributor',
  'retailer',
  'cooperative',
  'exporter',
];

export const BUYER_CAPABILITIES: readonly AccountCapability[] = [
  'consumer',
  'business_buyer',
];

export function hasProducerCapability(capabilities?: AccountCapability[], legacyRole?: string): boolean {
  if (Array.isArray(capabilities) && capabilities.length > 0) {
    return capabilities.some((c) => PRODUCER_CAPABILITIES.includes(c));
  }
  return legacyRole === 'artisan';
}

export function hasBuyerCapability(capabilities?: AccountCapability[], legacyRole?: string): boolean {
  if (Array.isArray(capabilities) && capabilities.length > 0) {
    return capabilities.some((c) => BUYER_CAPABILITIES.includes(c));
  }
  return legacyRole !== 'artisan';
}

export function canManageBusinessResource(
  actorUid: string | null | undefined,
  resourceOwnerUid: string | null | undefined,
  isAdmin = false,
): boolean {
  if (isAdmin) return true;
  return Boolean(actorUid && resourceOwnerUid && actorUid === resourceOwnerUid);
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  return new Date().toISOString();
}

function makePostId(): string {
  const arr = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  return `post-${Date.now().toString(36)}-${hex}`;
}

function mapPost(id: string, d: Record<string, unknown>): BusinessPost {
  return {
    id,
    businessId: String(d.businessId ?? ''),
    ownerUid: String(d.ownerUid ?? ''),
    businessName: String(d.businessName ?? ''),
    district: String(d.district ?? ''),
    postType: (d.postType as BusinessPostType) || 'workshop_update',
    title: String(d.title ?? ''),
    body: String(d.body ?? ''),
    imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : undefined,
    category: typeof d.category === 'string' ? (d.category as CraftCategory) : undefined,
    status: d.status === 'published' ? 'published' : 'draft',
    createdAt: toIso(d.createdAt),
    updatedAt: toIso(d.updatedAt ?? d.createdAt),
  };
}

export interface CreateBusinessPostInput {
  businessId: string;
  ownerUid: string;
  businessName: string;
  district: string;
  postType: BusinessPostType;
  title: string;
  body: string;
  imageUrl?: string;
  category?: CraftCategory;
  status: BusinessPostStatus;
}

export async function createBusinessPost(input: CreateBusinessPostInput): Promise<string> {
  const postId = makePostId();
  const safeUrl =
    input.imageUrl && /^https?:\/\//i.test(input.imageUrl.trim())
      ? input.imageUrl.trim().slice(0, 300)
      : '';

  const payload: Record<string, unknown> = {
    businessId: input.businessId,
    ownerUid: input.ownerUid,
    businessName: input.businessName.trim().slice(0, 120),
    district: input.district.trim().slice(0, 64),
    postType: input.postType,
    title: input.title.trim().slice(0, 140),
    body: input.body.trim().slice(0, 1200),
    status: input.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (safeUrl) payload.imageUrl = safeUrl;
  if (input.category) payload.category = input.category;

  try {
    await setDoc(doc(db, 'businessPosts', postId), payload);
    return postId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `businessPosts/${postId}`);
  }
}

export async function updateBusinessPost(
  postId: string,
  patch: Partial<{
    title: string;
    body: string;
    postType: BusinessPostType;
    category: CraftCategory;
    imageUrl: string;
    status: BusinessPostStatus;
  }>,
): Promise<void> {
  const safePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) safePatch.title = patch.title.trim().slice(0, 140);
  if (patch.body !== undefined) safePatch.body = patch.body.trim().slice(0, 1200);
  if (patch.postType) safePatch.postType = patch.postType;
  if (patch.category) safePatch.category = patch.category;
  if (patch.status) safePatch.status = patch.status;
  if (patch.imageUrl !== undefined) {
    safePatch.imageUrl = /^https?:\/\//i.test(patch.imageUrl.trim())
      ? patch.imageUrl.trim().slice(0, 300)
      : '';
  }

  try {
    await updateDoc(doc(db, 'businessPosts', postId), safePatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `businessPosts/${postId}`);
  }
}

export async function deleteBusinessPost(postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'businessPosts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `businessPosts/${postId}`);
  }
}

export async function fetchPublishedFeedPosts(maxItems = 24): Promise<BusinessPost[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'businessPosts'),
        where('status', '==', 'published'),
        limit(maxItems),
      ),
    );
    return snap.docs
      .map((d) => mapPost(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function fetchPublishedPostsByBusiness(businessId: string): Promise<BusinessPost[]> {
  if (!businessId) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'businessPosts'),
        where('businessId', '==', businessId),
        where('status', '==', 'published'),
        limit(30),
      ),
    );
    return snap.docs
      .map((d) => mapPost(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function fetchPostsByOwner(ownerUid: string): Promise<BusinessPost[]> {
  if (!ownerUid) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'businessPosts'),
        where('ownerUid', '==', ownerUid),
        limit(40),
      ),
    );
    return snap.docs
      .map((d) => mapPost(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'businessPosts');
  }
}
