import type { CraftCategory, Producer, Product } from '../types/catalog';
import type { AllocationLine, OrderProposalPlan } from '../types/assistant';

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
  'Jaipur',
  'Varanasi',
  'Lucknow',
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
  neededBy?: string;
  deliveryCity?: string;
  preferredDistrict?: string;
  productQuery?: string;
}

/**
 * Deterministic bulk order matcher (plain TypeScript code, never AI-invented math).
 * Filters eligible items by category, positive capacity, and leadDays <= daysLeft,
 * sorts by unit price ascending then producer rating descending, and splits cleanly.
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

  const baseEligible = products.filter(
    (item) =>
      item.category === input.category &&
      item.available > 0 &&
      item.leadDays <= daysLeft,
  );

  // Deduplicate if same name+district exists in both core & registry: prefer live/core Firestore items first
  const sortedByScore = (list: Product[]) =>
    [...list].sort((a, b) => {
      if (a.priceInr !== b.priceInr) {
        return a.priceInr - b.priceInr;
      }
      const coreBoostA = a.isRegistryItem ? 1 : 0;
      const coreBoostB = b.isRegistryItem ? 1 : 0;
      if (coreBoostA !== coreBoostB) {
        return coreBoostA - coreBoostB;
      }
      const ratingA = producerById.get(a.producerId)?.rating ?? 0;
      const ratingB = producerById.get(b.producerId)?.rating ?? 0;
      return ratingB - ratingA;
    });

  let workingPool = baseEligible;
  let usedFallbackToCategory = false;

  if (input.preferredDistrict) {
    const lowerDist = input.preferredDistrict.trim().toLowerCase();
    const distPool = baseEligible.filter((item) => item.district.toLowerCase() === lowerDist);
    const distCapacity = distPool.reduce((sum, item) => sum + item.available, 0);
    if (distPool.length > 0 && distCapacity >= quantity) {
      workingPool = distPool;
    } else if (distPool.length > 0) {
      // Keep preferred district items first, then widen if needed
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
      const qCap = qPool.reduce((sum, item) => sum + item.available, 0);
      if (qPool.length > 0 && qCap >= quantity) {
        workingPool = qPool;
      } else if (qPool.length > 0) {
        // Still try specific matches even if shortfall occurs so buyer gets accurate item availability
        workingPool = qPool;
      }
    }
  }

  // Prefer core Firestore items first when the core pool can satisfy the entire order
  const coreOnlyPool = workingPool.filter(
    (item) => !item.isRegistryItem && CORE_FIRESTORE_DISTRICTS.has(item.district),
  );
  const coreCapacity = coreOnlyPool.reduce((sum, item) => sum + item.available, 0);
  const finalPool =
    coreOnlyPool.length > 0 &&
    coreCapacity >= quantity &&
    CORE_FIRESTORE_CATEGORIES.has(input.category)
      ? sortedByScore(coreOnlyPool)
      : sortedByScore(workingPool);

  let remaining = quantity;
  const allocations: AllocationLine[] = [];

  for (const item of finalPool) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, item.available);
    if (take <= 0) continue;

    const producer = producerById.get(item.producerId);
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
      available: item.available,
      isRegistryItem: item.isRegistryItem,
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
    CORE_FIRESTORE_CATEGORIES.has(input.category) &&
    allocations.every(
      (line) => !line.isRegistryItem && CORE_FIRESTORE_DISTRICTS.has(line.district),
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
