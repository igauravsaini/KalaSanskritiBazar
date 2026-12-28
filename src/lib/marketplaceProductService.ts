import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { computeAvailableToPromise } from './capacityService';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { CraftCategory, Product } from '../types/catalog';
import type { ListingStatus, ProductClassification } from '../types/marketplace';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  return new Date().toISOString();
}

export function mapFirestoreProduct(id: string, data: Record<string, unknown>): Product {
  const readyStock = typeof data.readyStock === 'number' ? data.readyStock : Number(data.available ?? 0);
  const monthly = typeof data.monthlyProductionCapacity === 'number' ? data.monthlyProductionCapacity : 0;
  const committed = typeof data.committedQuantity === 'number' ? data.committedQuantity : 0;
  const reserved = typeof data.reservedQuantity === 'number' ? data.reservedQuantity : 0;
  const atp =
    typeof data.availableToPromise === 'number'
      ? data.availableToPromise
      : typeof data.readyStock === 'number' || typeof data.monthlyProductionCapacity === 'number'
        ? computeAvailableToPromise({ readyStock, monthlyProductionCapacity: monthly, committedQuantity: committed, reservedQuantity: reserved })
        : Number(data.available ?? 0);

  return {
    id,
    producerId: String(data.producerId ?? data.businessId ?? ''),
    businessId: typeof data.businessId === 'string' ? data.businessId : undefined,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    name: String(data.name ?? ''),
    nameHi: String(data.nameHi ?? data.name ?? ''),
    category: (data.category as CraftCategory) || 'craft',
    subcategory: typeof data.subcategory === 'string' ? data.subcategory : undefined,
    productTypes: Array.isArray(data.productTypes)
      ? (data.productTypes as ProductClassification[])
      : data.isGiLogo
        ? ['gi']
        : ['regional'],
    district: String(data.district ?? ''),
    state: typeof data.state === 'string' ? data.state : 'Uttar Pradesh',
    productionLocation:
      typeof data.productionLocation === 'string' ? data.productionLocation : undefined,
    priceInr: Number(data.priceInr ?? 0),
    priceUnit: typeof data.priceUnit === 'string' ? data.priceUnit : 'piece',
    minimumOrderQuantity:
      typeof data.minimumOrderQuantity === 'number' ? data.minimumOrderQuantity : 1,
    maximumOrderQuantity:
      typeof data.maximumOrderQuantity === 'number' ? data.maximumOrderQuantity : undefined,
    readyStock,
    monthlyProductionCapacity: monthly,
    committedQuantity: committed,
    reservedQuantity: reserved,
    availableToPromise: atp,
    leadDays: Number(data.leadDays ?? 14),
    available: atp,
    capacityUpdatedAt: toIso(data.capacityUpdatedAt),
    imageUrl: String(data.imageUrl ?? ''),
    story: String(data.story ?? ''),
    storyHi: String(data.storyHi ?? data.story ?? ''),
    customisationOptions:
      typeof data.customisationOptions === 'string' ? data.customisationOptions : undefined,
    listingStatus: (data.listingStatus as ListingStatus) || (data.isSampleData ? 'active' : 'draft'),
    giClaimId: typeof data.giClaimId === 'string' ? data.giClaimId : undefined,
    isSampleData: Boolean(data.isSampleData),
    createdBy: String(data.createdBy ?? ''),
    supplierRole:
      data.supplierRole === 'distributor' || data.supplierRole === 'both'
        ? data.supplierRole
        : 'producer',
  };
}

export interface CreateLiveProductInput {
  ownerUid: string;
  businessId: string;
  supplierRole?: 'producer' | 'distributor' | 'both';
  name: string;
  nameHi?: string;
  category: CraftCategory;
  productTypes: ProductClassification[];
  district: string;
  state: string;
  productionLocation?: string;
  priceInr: number;
  priceUnit?: string;
  minimumOrderQuantity: number;
  maximumOrderQuantity?: number;
  readyStock: number;
  monthlyProductionCapacity: number;
  leadDays: number;
  imageUrl: string;
  story: string;
  storyHi?: string;
  customisationOptions?: string;
  listingStatus: 'draft' | 'pending';
}

export async function createLiveProduct(input: CreateLiveProductInput): Promise<string> {
  const productId = `prod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const readyStock = Math.max(0, Math.min(100_000, Math.round(input.readyStock)));
  const monthly = Math.max(0, Math.min(100_000, Math.round(input.monthlyProductionCapacity)));
  const atp = computeAvailableToPromise({
    readyStock,
    monthlyProductionCapacity: monthly,
    committedQuantity: 0,
    reservedQuantity: 0,
  });

  // Never store huge base64 blobs inside Firestore documents
  const safeImageUrl =
    input.imageUrl.startsWith('data:') && input.imageUrl.length > 300
      ? ''
      : input.imageUrl.trim().slice(0, 300);

  const safeStory = input.story.trim().slice(0, 1000);
  const safeStoryHi = (input.storyHi?.trim() || safeStory).slice(0, 1400);

  const payload: Record<string, unknown> = {
    producerId: input.businessId,
    businessId: input.businessId,
    ownerUid: input.ownerUid,
    name: input.name.trim().slice(0, 140),
    nameHi: (input.nameHi?.trim() || input.name.trim()).slice(0, 180),
    category: input.category,
    productTypes: input.productTypes.length > 0 ? input.productTypes.slice(0, 4) : ['regional'],
    district: input.district.trim().slice(0, 64),
    state: (input.state || 'Uttar Pradesh').trim().slice(0, 64),
    priceInr: Math.max(1, Math.min(1_000_000, Math.round(input.priceInr))),
    priceUnit: (input.priceUnit || 'piece').trim().slice(0, 32),
    minimumOrderQuantity: Math.max(1, Math.min(100_000, Math.round(input.minimumOrderQuantity))),
    readyStock,
    monthlyProductionCapacity: monthly,
    committedQuantity: 0,
    reservedQuantity: 0,
    availableToPromise: atp,
    leadDays: Math.max(1, Math.min(365, Math.round(input.leadDays))),
    available: atp,
    capacityUpdatedAt: serverTimestamp(),
    imageUrl: safeImageUrl,
    story: safeStory.length >= 10 ? safeStory : `${safeStory} — handcrafted in ${input.district}.`.slice(0, 1000),
    storyHi: safeStoryHi.length >= 10 ? safeStoryHi : `${safeStoryHi} — ${input.district} से निर्मित।`.slice(0, 1400),
    listingStatus: input.listingStatus,
    supplierRole: input.supplierRole || 'producer',
    isSampleData: false,
    createdBy: input.ownerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.productionLocation?.trim()) {
    payload.productionLocation = input.productionLocation.trim().slice(0, 160);
  }
  if (input.maximumOrderQuantity && input.maximumOrderQuantity > 0) {
    payload.maximumOrderQuantity = Math.max(
      input.minimumOrderQuantity,
      Math.min(100_000, Math.round(input.maximumOrderQuantity)),
    );
  }
  if (input.customisationOptions?.trim()) {
    payload.customisationOptions = input.customisationOptions.trim().slice(0, 300);
  }

  try {
    await setDoc(doc(db, 'products', productId), payload);
    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `products/${productId}`);
  }
}

export async function updateLiveProductCapacity(
  productId: string,
  updates: {
    readyStock: number;
    monthlyProductionCapacity: number;
    leadDays?: number;
  },
): Promise<number> {
  const prodRef = doc(db, 'products', productId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(prodRef);
      if (!snap.exists()) {
        throw new Error('Product not found.');
      }
      const existing = snap.data();
      const committed = Number(existing.committedQuantity ?? 0);
      const reserved = Number(existing.reservedQuantity ?? 0);
      const readyStock = Math.max(0, Math.min(100_000, Math.round(updates.readyStock)));
      const monthly = Math.max(0, Math.min(100_000, Math.round(updates.monthlyProductionCapacity)));
      const atp = computeAvailableToPromise({
        readyStock,
        monthlyProductionCapacity: monthly,
        committedQuantity: committed,
        reservedQuantity: reserved,
      });

      const patch: Record<string, unknown> = {
        readyStock,
        monthlyProductionCapacity: monthly,
        availableToPromise: atp,
        available: atp,
        capacityUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (updates.leadDays !== undefined) {
        patch.leadDays = Math.max(1, Math.min(365, Math.round(updates.leadDays)));
      }
      tx.update(prodRef, patch);

      const actorUid = String(existing.ownerUid ?? '');
      const businessId = String(existing.businessId ?? '');
      if (actorUid && businessId) {
        const ledgerId = `clg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        tx.set(doc(db, 'capacityLedger', ledgerId), {
          productId,
          businessId,
          actorUid,
          eventType: 'owner_adjustment',
          deltaReserved: 0,
          deltaCommitted: 0,
          resultingReadyStock: readyStock,
          resultingMonthlyCapacity: monthly,
          resultingReserved: reserved,
          resultingCommitted: committed,
          resultingAtp: atp,
          note: 'Owner updated ready stock / monthly production capacity.',
          createdAt: serverTimestamp(),
        });
      }
      return atp;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function updateLiveProductListing(
  productId: string,
  patch: Partial<{
    name: string;
    nameHi: string;
    priceInr: number;
    leadDays: number;
    story: string;
    storyHi: string;
    listingStatus: 'draft' | 'pending' | 'paused' | 'archived';
  }>,
): Promise<void> {
  const safePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name) safePatch.name = patch.name.trim().slice(0, 140);
  if (patch.nameHi) safePatch.nameHi = patch.nameHi.trim().slice(0, 180);
  if (patch.priceInr !== undefined) safePatch.priceInr = Math.max(1, Math.min(1_000_000, Math.round(patch.priceInr)));
  if (patch.leadDays !== undefined) safePatch.leadDays = Math.max(1, Math.min(365, Math.round(patch.leadDays)));
  if (patch.story) safePatch.story = patch.story.trim().slice(0, 1000);
  if (patch.storyHi) safePatch.storyHi = patch.storyHi.trim().slice(0, 1400);
  if (patch.listingStatus) safePatch.listingStatus = patch.listingStatus;

  try {
    await updateDoc(doc(db, 'products', productId), safePatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function fetchActiveLiveProducts(maxItems = 80): Promise<Product[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'products'),
        where('isSampleData', '==', false),
        where('listingStatus', '==', 'active'),
        limit(maxItems),
      ),
    );
    return snap.docs.map((d) => mapFirestoreProduct(d.id, d.data() as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function fetchProductsByOwner(ownerUid: string): Promise<Product[]> {
  if (!ownerUid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'products'), where('ownerUid', '==', ownerUid), limit(50)),
    );
    return snap.docs.map((d) => mapFirestoreProduct(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchProductsByBusiness(businessId: string): Promise<Product[]> {
  if (!businessId) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'products'),
        where('businessId', '==', businessId),
        where('listingStatus', '==', 'active'),
        limit(50),
      ),
    );
    return snap.docs.map((d) => mapFirestoreProduct(d.id, d.data() as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function fetchProductsByBusinessForOwner(
  businessId: string,
  ownerUid: string,
): Promise<Product[]> {
  if (!businessId || !ownerUid) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'products'),
        where('businessId', '==', businessId),
        where('ownerUid', '==', ownerUid),
        limit(50),
      ),
    );
    return snap.docs.map((d) => mapFirestoreProduct(d.id, d.data() as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function fetchAllLiveProductsForAdmin(maxItems = 80): Promise<Product[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'products'), where('isSampleData', '==', false), limit(maxItems)),
    );
    return snap.docs.map((d) => mapFirestoreProduct(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}
