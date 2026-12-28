import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getPreviewCatalog } from '../data/seedData';
import { getUpGiRegistryData, normalizeUpDistrict } from '../data/upGiDirectory';
import { fetchApprovedBusinesses } from '../lib/businessService';
import { fetchCatalogFromFirestore, seedSampleCatalog } from '../lib/catalogService';
import { getCachedCatalogCounts, type GiCatalogCounts } from '../lib/giCache';
import {
  fetchActiveLiveProducts,
  updateLiveProductCapacity,
} from '../lib/marketplaceProductService';
import type { Producer, Product } from '../types/catalog';
import type { BusinessPublicProfile } from '../types/marketplace';

export type CatalogDataSource = 'firestore' | 'preview' | 'empty';

// Legacy localStorage keys kept read-only for explicit signed-in draft migration
const LEGACY_CUSTOM_LISTINGS_KEY = 'ksb_producer_custom_listings_v1';

export interface LegacyLocalDraft {
  producers: Producer[];
  products: Product[];
}

function readLegacyLocalDrafts(): LegacyLocalDraft {
  try {
    const raw = window.localStorage.getItem(LEGACY_CUSTOM_LISTINGS_KEY);
    if (!raw) return { producers: [], products: [] };
    const parsed = JSON.parse(raw) as Partial<LegacyLocalDraft>;
    return {
      producers: Array.isArray(parsed.producers) ? parsed.producers : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
    };
  } catch {
    return { producers: [], products: [] };
  }
}

interface CatalogContextValue {
  coreProducers: Producer[];
  coreProducts: Product[];
  liveProducts: Product[];
  approvedBusinesses: BusinessPublicProfile[];
  producers: Producer[];
  products: Product[];
  producerById: Map<string, Producer>;
  catalogCounts: GiCatalogCounts;
  legacyLocalDrafts: LegacyLocalDraft;
  clearLegacyLocalDrafts: () => void;
  source: CatalogDataSource;
  loading: boolean;
  error: string | null;
  seeding: boolean;
  seedNotice: 'seeded' | 'already_seeded' | null;
  seedError: string | null;
  refresh: () => Promise<void>;
  seedDatabase: () => Promise<void>;
  addProducerListing: (product: Product, producer?: Producer) => void;
  updateProductCapacity: (productId: string, available: number) => Promise<'firestore' | 'local'>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [coreProducers, setCoreProducers] = useState<Producer[]>([]);
  const [coreProducts, setCoreProducts] = useState<Product[]>([]);
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [approvedBusinesses, setApprovedBusinesses] = useState<BusinessPublicProfile[]>([]);
  const [legacyLocalDrafts, setLegacyLocalDrafts] = useState<LegacyLocalDraft>(() =>
    typeof window !== 'undefined' ? readLegacyLocalDrafts() : { producers: [], products: [] },
  );
  const [source, setSource] = useState<CatalogDataSource>('empty');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState<boolean>(false);
  const [seedNotice, setSeedNotice] = useState<'seeded' | 'already_seeded' | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);

  const registry = useMemo(() => getUpGiRegistryData(), []);

  const applyPreview = useCallback(() => {
    const preview = getPreviewCatalog();
    setCoreProducers(preview.producers);
    setCoreProducts(preview.products);
    setSource('preview');
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sampleResult, activeLive, businesses] = await Promise.all([
        fetchCatalogFromFirestore().catch(() => ({ producers: [], products: [], source: 'empty' as const })),
        fetchActiveLiveProducts(80).catch(() => []),
        fetchApprovedBusinesses(60).catch(() => []),
      ]);
      setLiveProducts(activeLive);
      setApprovedBusinesses(businesses);
      if (sampleResult.source === 'firestore' && sampleResult.products.length > 0) {
        setCoreProducers(sampleResult.producers);
        setCoreProducts(sampleResult.products);
        setSource('firestore');
      } else {
        applyPreview();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [applyPreview]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const seedDatabase = useCallback(async () => {
    setSeeding(true);
    setSeedError(null);
    setSeedNotice(null);
    try {
      const status = await seedSampleCatalog();
      setSeedNotice(status);
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setSeedError(message);
    } finally {
      setSeeding(false);
    }
  }, [refresh]);

  const clearLegacyLocalDrafts = useCallback(() => {
    try {
      window.localStorage.removeItem(LEGACY_CUSTOM_LISTINGS_KEY);
    } catch {
      // ignore
    }
    setLegacyLocalDrafts({ producers: [], products: [] });
  }, []);

  // Kept only to update in-memory UI immediately after a Firestore create completes
  const addProducerListing = useCallback((product: Product, producer?: Producer) => {
    if (!product.isSampleData && product.listingStatus === 'active') {
      setLiveProducts((prev) => [product, ...prev.filter((p) => p.id !== product.id)]);
    }
    if (producer && !producer.isSampleData) {
      setCoreProducers((prev) =>
        prev.some((p) => p.id === producer.id) ? prev : [producer, ...prev],
      );
    }
  }, []);

  const updateProductCapacity = useCallback(
    async (productId: string, available: number): Promise<'firestore' | 'local'> => {
      const safeQty = Math.max(0, Math.min(100_000, Math.round(available)));
      const isLive = liveProducts.some((p) => p.id === productId);
      if (isLive) {
        const atp = await updateLiveProductCapacity(productId, {
          readyStock: safeQty,
          monthlyProductionCapacity: 0,
        });
        const nowIso = new Date().toISOString();
        setLiveProducts((prev) =>
          prev.map((item) =>
            item.id === productId
              ? { ...item, readyStock: safeQty, availableToPromise: atp, available: atp, capacityUpdatedAt: nowIso }
              : item,
          ),
        );
        return 'firestore';
      }
      return 'local';
    },
    [liveProducts],
  );

  // Convert approved real businesses into Producer view records (strictly distinct from sample data)
  const liveBusinessProducers = useMemo<Producer[]>(() => {
    return approvedBusinesses.map((biz) => ({
      id: biz.businessId,
      businessId: biz.businessId,
      name: biz.displayName,
      nameHi: biz.displayName,
      district: biz.district,
      state: biz.state,
      craft: biz.categories[0] || 'craft',
      verification: biz.publicVerificationSummary.businessVerified
        ? 'Verified Record'
        : 'Pending Review',
      rating: 0,
      isSampleData: false,
      createdBy: biz.ownerUid,
      supplierRole: biz.supplierRole,
    }));
  }, [approvedBusinesses]);

  // Unified catalog: live approved Firestore items first, then labeled sample core items, then UP GI directory
  const producers = useMemo(() => {
    const seen = new Set<string>();
    const combined: Producer[] = [];
    for (const p of [...liveBusinessProducers, ...coreProducers, ...registry.producers]) {
      const district = normalizeUpDistrict(p.district) ?? (p.isSampleData ? null : p.district);
      if (!district) continue;
      if (!seen.has(p.id)) {
        seen.add(p.id);
        combined.push(district === p.district ? p : { ...p, district });
      }
    }
    return combined;
  }, [liveBusinessProducers, coreProducers, registry.producers]);

  const products = useMemo(() => {
    const seen = new Set<string>();
    const combined: Product[] = [];
    for (const item of [...liveProducts, ...coreProducts, ...registry.products]) {
      const district = normalizeUpDistrict(item.district) ?? (item.isSampleData ? null : item.district);
      if (!district) continue;
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(district === item.district ? item : { ...item, district });
      }
    }
    return combined;
  }, [liveProducts, coreProducts, registry.products]);

  const producerById = useMemo(() => {
    const map = new Map<string, Producer>();
    for (const producer of producers) {
      map.set(producer.id, producer);
    }
    return map;
  }, [producers]);

  const catalogCounts = useMemo(() => getCachedCatalogCounts(products), [products]);

  const value = useMemo<CatalogContextValue>(
    () => ({
      coreProducers,
      coreProducts,
      liveProducts,
      approvedBusinesses,
      producers,
      products,
      producerById,
      catalogCounts,
      legacyLocalDrafts,
      clearLegacyLocalDrafts,
      source,
      loading,
      error,
      seeding,
      seedNotice,
      seedError,
      refresh,
      seedDatabase,
      addProducerListing,
      updateProductCapacity,
    }),
    [
      coreProducers,
      coreProducts,
      liveProducts,
      approvedBusinesses,
      producers,
      products,
      producerById,
      catalogCounts,
      legacyLocalDrafts,
      clearLegacyLocalDrafts,
      source,
      loading,
      error,
      seeding,
      seedNotice,
      seedError,
      refresh,
      seedDatabase,
      addProducerListing,
      updateProductCapacity,
    ],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used within CatalogProvider');
  return ctx;
}
