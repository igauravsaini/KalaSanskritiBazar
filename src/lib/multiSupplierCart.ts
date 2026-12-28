import type { CraftCategory } from '../types/catalog';
import type { MultiSupplierCartItem, MultiSupplierGroup } from '../types/marketplace';

/**
 * Groups multi-supplier draft items by business profile (producer/distributor).
 * Supports both:
 *  - same craft split across multiple producers
 *  - different crafts sourced from different producers
 */
export function groupCartBySupplier(items: MultiSupplierCartItem[]): MultiSupplierGroup[] {
  const byBiz = new Map<string, MultiSupplierGroup>();

  for (const raw of items) {
    const qty = Math.max(1, Math.round(raw.quantity));
    const item: MultiSupplierCartItem = { ...raw, quantity: qty };
    const existing = byBiz.get(item.businessId);
    if (!existing) {
      byBiz.set(item.businessId, {
        businessId: item.businessId,
        businessName: item.businessName,
        supplierOwnerUid: item.supplierOwnerUid,
        district: item.district,
        isLiveListing: item.isLiveListing,
        categories: [item.category],
        totalQuantity: qty,
        subtotalInr: qty * Math.round(item.unitPriceInr),
        maxLeadDays: item.leadDays,
        items: [item],
      });
    } else {
      existing.items.push(item);
      existing.totalQuantity += qty;
      existing.subtotalInr += qty * Math.round(item.unitPriceInr);
      existing.maxLeadDays = Math.max(existing.maxLeadDays, item.leadDays);
      if (!existing.categories.includes(item.category)) {
        existing.categories.push(item.category);
      }
      if (item.isLiveListing) existing.isLiveListing = true;
    }
  }

  return Array.from(byBiz.values()).sort((a, b) => a.businessName.localeCompare(b.businessName));
}

export interface MultiSupplierDraftSummary {
  supplierCount: number;
  lineCount: number;
  totalQuantity: number;
  totalInr: number;
  maxLeadDays: number;
  distinctCategories: CraftCategory[];
  splitSameCraftSuppliers: boolean;
  multiCraftOrder: boolean;
  hasLiveSuppliers: boolean;
  hasSampleItems: boolean;
  groups: MultiSupplierGroup[];
}

export function summarizeMultiSupplierDraft(items: MultiSupplierCartItem[]): MultiSupplierDraftSummary {
  const groups = groupCartBySupplier(items);
  const categoriesSet = new Set<CraftCategory>();
  const suppliersByCategory = new Map<CraftCategory, Set<string>>();

  let totalQuantity = 0;
  let totalInr = 0;
  let maxLeadDays = 0;
  let hasLiveSuppliers = false;
  let hasSampleItems = false;

  for (const item of items) {
    const qty = Math.max(1, Math.round(item.quantity));
    categoriesSet.add(item.category);
    const bizSet = suppliersByCategory.get(item.category) ?? new Set<string>();
    bizSet.add(item.businessId);
    suppliersByCategory.set(item.category, bizSet);

    totalQuantity += qty;
    totalInr += qty * Math.round(item.unitPriceInr);
    maxLeadDays = Math.max(maxLeadDays, item.leadDays);
    if (item.isLiveListing) hasLiveSuppliers = true;
    else hasSampleItems = true;
  }

  const splitSameCraftSuppliers = Array.from(suppliersByCategory.values()).some((set) => set.size > 1);
  const distinctCategories = Array.from(categoriesSet);

  return {
    supplierCount: groups.length,
    lineCount: items.length,
    totalQuantity,
    totalInr,
    maxLeadDays,
    distinctCategories,
    splitSameCraftSuppliers,
    multiCraftOrder: distinctCategories.length > 1,
    hasLiveSuppliers,
    hasSampleItems,
    groups,
  };
}
