import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import type { CraftCategory, Product } from '../types/catalog';

export interface GiCatalogCounts {
  totalProducts: number;
  giLogoCount: number;
  districtCount: number;
  byCategory: Map<CraftCategory, number>;
  byDistrict: Map<string, number>;
}

const STATIC_DISTRICT_CACHE = {
  districts: ALL_DISTRICTS,
  hindiMap: DISTRICT_HINDI_MAP,
};

let lastProductsRef: Product[] | null = null;
let lastProductsLen = -1;
let lastCountsCache: GiCatalogCounts | null = null;

/**
 * Memoized in-memory cache of static GI district metadata.
 */
export function getCachedDistrictMetadata() {
  return STATIC_DISTRICT_CACHE;
}

/**
 * Computes and caches category, district, and GI Logo counts in memory
 * so switching Hindi/English or opening filters is instantaneous.
 */
export function getCachedCatalogCounts(products: Product[]): GiCatalogCounts {
  if (
    lastCountsCache &&
    lastProductsRef === products &&
    lastProductsLen === products.length
  ) {
    return lastCountsCache;
  }

  const byCategory = new Map<CraftCategory, number>();
  const byDistrict = new Map<string, number>();
  let giLogoCount = 0;

  for (const item of products) {
    byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + 1);
    byDistrict.set(item.district, (byDistrict.get(item.district) ?? 0) + 1);
    if (item.isGiLogo) giLogoCount += 1;
  }

  lastProductsRef = products;
  lastProductsLen = products.length;
  lastCountsCache = {
    totalProducts: products.length,
    giLogoCount,
    districtCount: byDistrict.size,
    byCategory,
    byDistrict,
  };

  return lastCountsCache;
}
