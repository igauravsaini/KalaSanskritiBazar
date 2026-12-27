import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useCatalog } from './CatalogContext';
import type { Product } from '../types/catalog';

const STORAGE_KEY = 'ksb_compare_ids_v1';
const MAX_COMPARE_ITEMS = 3;

interface CompareContextValue {
  compareIds: string[];
  items: Product[];
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  isSelected: (productId: string) => boolean;
  toggleItem: (productId: string) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
  maxReachedNotice: boolean;
}

const CompareContext = createContext<CompareContextValue | null>(null);

function loadStoredIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string').slice(0, MAX_COMPARE_ITEMS);
  } catch {
    return [];
  }
}

export function CompareProvider({ children }: { children: ReactNode }) {
  const { products } = useCatalog();
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    typeof window !== 'undefined' ? loadStoredIds() : [],
  );
  const [isOpen, setOpen] = useState(false);
  const [maxReachedNotice, setMaxReachedNotice] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compareIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [compareIds]);

  useEffect(() => {
    if (!maxReachedNotice) return;
    const timer = window.setTimeout(() => setMaxReachedNotice(false), 2800);
    return () => window.clearTimeout(timer);
  }, [maxReachedNotice]);

  const toggleItem = useCallback((productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= MAX_COMPARE_ITEMS) {
        setMaxReachedNotice(true);
        return prev;
      }
      return [...prev, productId];
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setCompareIds((prev) => prev.filter((id) => id !== productId));
  }, []);

  const clear = useCallback(() => {
    setCompareIds([]);
    setOpen(false);
  }, []);

  const isSelected = useCallback(
    (productId: string) => compareIds.includes(productId),
    [compareIds],
  );

  const items = useMemo(() => {
    if (compareIds.length === 0) return [];
    const map = new Map(products.map((p) => [p.id, p]));
    return compareIds.map((id) => map.get(id)).filter((p): p is Product => Boolean(p));
  }, [compareIds, products]);

  const value = useMemo<CompareContextValue>(
    () => ({
      compareIds,
      items,
      isOpen,
      setOpen,
      isSelected,
      toggleItem,
      removeItem,
      clear,
      maxReachedNotice,
    }),
    [compareIds, items, isOpen, isSelected, toggleItem, removeItem, clear, maxReachedNotice],
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) {
    throw new Error('useCompare must be used within CompareProvider');
  }
  return ctx;
}
