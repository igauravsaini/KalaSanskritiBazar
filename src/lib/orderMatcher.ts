import type { CraftCategory, Producer, Product } from '../types/catalog';
import type { AllocationLine, OrderProposalPlan } from '../types/assistant';

const CAPACITY_STALE_DAYS = 14;

function isCapacityStale(updatedAtIso?: string): boolean {
  if (!updatedAtIso) return true;
  const parsed = Date.parse(updatedAtIso);
  if (Number.isNaN(parsed)) return true;
  return Date.now() - parsed > CAPACITY_STALE_DAYS * 86_400_000;
}

export const CORE_FIRESTORE_CATEGORIES = new Set<string>([
  'brass',
  'glass',
  'wood',
  'perfume',
  'pottery',
  'textile',
]);

export const CORE_FIRESTORE_DISTRICTS = new Set<string>([
  'Moradabad',
  'Firozabad',
  'Saharanpur',
  'Kannauj',
  'Varanasi',
  'Lucknow',
  'Bulandshahr',
  'Khurja',
]);

export function getFutureIsoDate(daysFromToday: number): string {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}

export function computeDaysLeft(neededByIso: string): number {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const parsed = new Date(`${neededByIso}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return 21;
  }
  const diff = Math.ceil((parsed.getTime() - today.getTime()) / 86_400_000);
  return Math.max(1, diff);
}

export interface MatchOrderInput {
  rawText: string;
  category: CraftCategory;
  quantity: number;
  budgetInr?: number;
  strictBudget?: boolean;
  neededBy?: string;
  deliveryCity?: string;
  preferredDistrict?: string;
  productQuery?: string;
  preferLiveOnly?: boolean;
}

export interface ExtendedAllocationLine extends AllocationLine {
  matchReasons?: string[];
  supplierRole?: 'producer' | 'distributor' | 'both';
  staleCapacity?: boolean;
  isLiveListing?: boolean;
  moq?: number;
}

/**
 * Deterministic bulk order matcher (plain TypeScript code, never AI-invented math).
 * Extends matching to live approved Firestore seller records while preserving full
 * backward compatibility with existing sample workshop behavior.
 */
export function matchBulkOrder(
  input: MatchOrderInput,
  producers: Producer[],
  products: Product[],
): OrderProposalPlan {
  const producerById = new Map<string, Producer>();
  for (const p of producers) {
    producerById.set(p.id, p);
  }

  const quantity = Math.max(1, Math.min(100_000, Math.round(input.quantity)));
  const neededBy =
    input.neededBy && /^\d{4}-\d{2}-\d{2}$/.test(input.neededBy)
      ? input.neededBy
      : getFutureIsoDate(21);
  const daysLeft = computeDaysLeft(neededBy);
  const deliveryCity = (input.deliveryCity || 'Delhi').trim().slice(0, 100);
  const budgetInr =
    typeof input.budgetInr === 'number' && Number.isFinite(input.budgetInr) && input.budgetInr > 0
      ? Math.round(input.budgetInr)
      : undefined;

  const getAvailableQty = (item: Product): number =>
    Math.max(0, Math.round(item.availableToPromise ?? item.available));

  const baseEligible = products.filter((item) => {
    if (item.category !== input.category) return false;
    if (input.preferLiveOnly && item.isSampleData) return false;
    const avail = getAvailableQty(item);
    if (avail <= 0) return false;
    if (item.leadDays > daysLeft) return false;
    if (item.minimumOrderQuantity && quantity < item.minimumOrderQuantity) return false;
    if (input.strictBudget && budgetInr) {
      const maxUnit = budgetInr / quantity;
      if (item.priceInr > maxUnit) return false;
    }
    return true;
  });

  // Sort: live verified listings preferred on tie, then lowest price, then highest rating
  const sortedByScore = (list: Product[]) =>
    [...list].sort((a, b) => {
      if (a.priceInr !== b.priceInr) return a.priceInr - b.priceInr;
      const liveBoostA = a.isSampleData ? 1 : 0;
      const liveBoostB = b.isSampleData ? 1 : 0;
      if (liveBoostA !== liveBoostB) return liveBoostA - liveBoostB;
      const coreBoostA = a.isRegistryItem ? 1 : 0;
      const coreBoostB = b.isRegistryItem ? 1 : 0;
      if (coreBoostA !== coreBoostB) return coreBoostA - coreBoostB;
      const ratingA = producerById.get(a.producerId)?.rating ?? 0;
      const ratingB = producerById.get(b.producerId)?.rating ?? 0;
      return ratingB - ratingA;
    });

  let workingPool = baseEligible;
  let usedFallbackToCategory = false;

  if (input.preferredDistrict) {
    const lowerDist = input.preferredDistrict.trim().toLowerCase();
    const distPool = baseEligible.filter((item) => item.district.toLowerCase() === lowerDist);
    const distCapacity = distPool.reduce((sum, item) => sum + getAvailableQty(item), 0);
    if (distPool.length > 0 && distCapacity >= quantity) {
      workingPool = distPool;
    } else if (distPool.length > 0) {
      usedFallbackToCategory = distCapacity < quantity;
      workingPool = baseEligible;
    }
  }

  const trimmedQuery = input.productQuery?.trim().toLowerCase();
  if (trimmedQuery) {
    const tokens = trimmedQuery.split(/\s+/).filter((t) => t.length >= 2);
    if (tokens.length > 0) {
      const qPool = workingPool.filter((item) => {
        const hay = `${item.name} ${item.nameHi} ${item.district}`.toLowerCase();
        return tokens.every((tok) => hay.includes(tok));
      });
      if (qPool.length > 0) {
        workingPool = qPool;
      }
    }
  }

  // Prefer live approved seller records or core Firestore items when they satisfy full qty
  const liveOrCorePool = workingPool.filter(
    (item) =>
      (!item.isSampleData && item.listingStatus === 'active') ||
      (!item.isRegistryItem && CORE_FIRESTORE_DISTRICTS.has(item.district)),
  );
  const liveOrCoreCap = liveOrCorePool.reduce((sum, item) => sum + getAvailableQty(item), 0);
  const finalPool =
    liveOrCorePool.length > 0 &&
    liveOrCoreCap >= quantity &&
    (liveOrCorePool.some((i) => !i.isSampleData) || CORE_FIRESTORE_CATEGORIES.has(input.category))
      ? sortedByScore(liveOrCorePool)
      : sortedByScore(workingPool);

  let remaining = quantity;
  const allocations: ExtendedAllocationLine[] = [];

  for (const item of finalPool) {
    if (remaining <= 0) break;
    const avail = getAvailableQty(item);
    const maxCap =
      item.maximumOrderQuantity && item.maximumOrderQuantity > 0
        ? Math.min(avail, item.maximumOrderQuantity)
        : avail;
    const take = Math.min(remaining, maxCap);
    if (take <= 0) continue;

    const producer = producerById.get(item.producerId);
    const reasons: string[] = [];
    if (input.preferredDistrict && item.district.toLowerCase() === input.preferredDistrict.trim().toLowerCase()) {
      reasons.push(`Matches preferred district (${item.district})`);
    }
    if (item.leadDays <= daysLeft) {
      reasons.push(`Ready in ${item.leadDays} days`);
    }
    if (!item.isSampleData) {
      reasons.push('Live seller listing');
    } else if (item.isGiLogo) {
      reasons.push('GI Logo tagged');
    }
    if (producer?.supplierRole === 'distributor') {
      reasons.push('Distributor');
    }

    allocations.push({
      productId: item.id,
      producerId: item.producerId,
      productName: item.name,
      productNameHi: item.nameHi,
      producerName: producer?.name ?? `${item.district} Workshop`,
      producerNameHi: producer?.nameHi ?? `${item.district} कार्यशाला`,
      district: item.district,
      quantity: take,
      unitPriceInr: item.priceInr,
      subtotalInr: take * item.priceInr,
      leadDays: item.leadDays,
      available: avail,
      isRegistryItem: item.isRegistryItem,
      matchReasons: reasons,
      supplierRole: producer?.supplierRole ?? item.supplierRole ?? 'producer',
      staleCapacity: isCapacityStale(item.capacityUpdatedAt),
      isLiveListing: !item.isSampleData,
      moq: item.minimumOrderQuantity ?? 1,
    });
    remaining -= take;
  }

  const allocatedQuantity = quantity - remaining;
  const shortfall = Math.max(0, remaining);
  const totalInr = allocations.reduce((sum, line) => sum + line.subtotalInr, 0);
  const overBudget = Boolean(budgetInr && totalInr > budgetInr);

  const canPersistToFirestore =
    shortfall === 0 &&
    allocations.length > 0 &&
    allocations.every(
      (line) =>
        Boolean(line.isLiveListing) ||
        (!line.isRegistryItem &&
          CORE_FIRESTORE_CATEGORIES.has(input.category) &&
          CORE_FIRESTORE_DISTRICTS.has(line.district)),
    );

  return {
    rawText: input.rawText.trim().slice(0, 1000) || `${quantity} ${input.category}`,
    category: input.category,
    productQuery: input.productQuery,
    preferredDistrict: input.preferredDistrict,
    quantity,
    allocatedQuantity,
    shortfall,
    budgetInr,
    overBudget,
    totalInr,
    neededBy,
    daysLeft,
    deliveryCity,
    allocations,
    canPersistToFirestore,
    usedFallbackToCategory,
  };
}
