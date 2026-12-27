import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { getPreviewCatalog } from '../data/seedData';
import { getUpGiRegistryData } from '../data/upGiDirectory';
import { fetchCatalogFromFirestore, seedSampleCatalog } from '../lib/catalogService';
import { db } from '../lib/firebase';
import { getCachedCatalogCounts, type GiCatalogCounts } from '../lib/giCache';
import type { Producer, Product } from '../types/catalog';

export type CatalogDataSource = 'firestore' | 'preview' | 'empty';

const CUSTOM_LISTINGS_KEY = 'ksb_producer_custom_listings_v1';
const CAPACITY_OVERRIDES_KEY = 'ksb_producer_capacity_overrides_v1';

interface CustomListingsStore {
  producers: Producer[];
  products: Product[];
}

function readCustomListings(): CustomListingsStore {
  try {
    const raw = window.localStorage.getItem(CUSTOM_LISTINGS_KEY);
    if (!raw) return { producers: [], products: [] };
    const parsed = JSON.parse(raw) as Partial<CustomListingsStore>;
    return {
      producers: Array.isArray(parsed.producers) ? parsed.producers : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
    };
  } catch {
    return { producers: [], products: [] };
  }
}

function readCapacityOverrides(): Record<string, { available: number; capacityUpdatedAt: string }> {
  try {
    const raw = window.localStorage.getItem(CAPACITY_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

interface CatalogContextValue {
  coreProducers: Producer[];
  coreProducts: Product[];
  producers: Producer[];
  products: Product[];
  producerById: Map<string, Producer>;
  catalogCounts: GiCatalogCounts;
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
  const [customStore, setCustomStore] = useState<CustomListingsStore>(() =>
    typeof window !== 'undefined' ? readCustomListings() : { producers: [], products: [] },
  );
  const [capacityOverrides, setCapacityOverrides] = useState<
    Record<string, { available: number; capacityUpdatedAt: string }>
  >(() => (typeof window !== 'undefined' ? readCapacityOverrides() : {}));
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
      const result = await fetchCatalogFromFirestore();
      if (result.source === 'firestore' && result.products.length > 0) {
        setCoreProducers(result.producers);
        setCoreProducts(result.products);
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
      const updated = await fetchCatalogFromFirestore();
      if (updated.source === 'firestore' && updated.products.length > 0) {
        setCoreProducers(updated.producers);
        setCoreProducts(updated.products);
        setSource('firestore');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setSeedError(message);
    } finally {
      setSeeding(false);
    }
  }, []);

  const addProducerListing = useCallback((product: Product, producer?: Producer) => {
    setCustomStore((prev) => {
      const nextProducers =
        producer && !prev.producers.some((p) => p.id === producer.id)
          ? [producer, ...prev.producers]
          : prev.producers;
      const nextProducts = [product, ...prev.products.filter((p) => p.id !== product.id)];
      const updated = { producers: nextProducers, products: nextProducts };
      try {
        window.localStorage.setItem(CUSTOM_LISTINGS_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota if large photo
      }
      return updated;
    });
  }, []);

  const updateProductCapacity = useCallback(
    async (productId: string, available: number): Promise<'firestore' | 'local'> => {
      const safeQty = Math.max(0, Math.min(100_000, Math.round(available)));
      const nowIso = new Date().toISOString();

      setCapacityOverrides((prev) => {
        const next = {
          ...prev,
          [productId]: { available: safeQty, capacityUpdatedAt: nowIso },
        };
        try {
          window.localStorage.setItem(CAPACITY_OVERRIDES_KEY, JSON.stringify(next));
        } catch {
          // Ignore quota error
        }
        return next;
      });

      const isCoreProduct = coreProducts.some((p) => p.id === productId);
      if (source === 'firestore' && isCoreProduct) {
        try {
          await updateDoc(doc(db, 'products', productId), {
            available: safeQty,
            capacityUpdatedAt: serverTimestamp(),
          });
          setCoreProducts((prev) =>
            prev.map((item) =>
              item.id === productId
                ? { ...item, available: safeQty, capacityUpdatedAt: nowIso }
                : item,
            ),
          );
          return 'firestore';
        } catch {
          return 'local';
        }
      }

      return 'local';
    },
    [coreProducts, source],
  );

  // Combined catalog: live/core Firestore items + producer studio custom listings + 42-district UP GI registry
  const producers = useMemo(() => {
    const seen = new Set<string>();
    const combined: Producer[] = [];
    for (const p of [...customStore.producers, ...coreProducers, ...registry.producers]) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        combined.push(p);
      }
    }
    return combined;
  }, [customStore.producers, coreProducers, registry.producers]);

  const products = useMemo(() => {
    const seen = new Set<string>();
    const combined: Product[] = [];
    for (const item of [...customStore.products, ...coreProducts, ...registry.products]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        const override = capacityOverrides[item.id];
        combined.push(override ? { ...item, ...override } : item);
      }
    }
    return combined;
  }, [customStore.products, coreProducts, registry.products, capacityOverrides]);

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
      producers,
      products,
      producerById,
      catalogCounts,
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
      producers,
      products,
      producerById,
      catalogCounts,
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
  if (!ctx) {
    throw new Error('useCatalog must be used within CatalogProvider');
  }
  return ctx;
}
