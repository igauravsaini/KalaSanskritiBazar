import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { summarizeMultiSupplierDraft, type MultiSupplierDraftSummary } from '../lib/multiSupplierCart';
import type { Producer, Product } from '../types/catalog';
import type { MultiSupplierCartItem } from '../types/marketplace';

const STORAGE_KEY = 'ksb_multi_supplier_draft_v1';

interface MultiSupplierCartContextValue {
  items: MultiSupplierCartItem[];
  summary: MultiSupplierDraftSummary;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  addProduct: (product: Product, producer?: Producer, qty?: number) => void;
  updateQuantity: (productId: string, qty: number) => void;
  removeProduct: (productId: string) => void;
  clearDraft: () => void;
  hasProduct: (productId: string) => boolean;
}

const MultiSupplierCartContext = createContext<MultiSupplierCartContextValue | null>(null);

function loadStored(): MultiSupplierCartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 40) : [];
  } catch {
    return [];
  }
}

export function MultiSupplierCartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<MultiSupplierCartItem[]>(() =>
    typeof window !== 'undefined' ? loadStored() : [],
  );
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  const addProduct = useCallback((product: Product, producer?: Producer, qty?: number) => {
    const defaultQty = qty ?? Math.max(1, product.minimumOrderQuantity ?? 1);
    const businessId = product.businessId || product.producerId;
    const businessName = producer?.name || `${product.district} Workshop`;
    const isLive = !product.isSampleData && Boolean(product.businessId);
    const maxAvail = Math.max(1, product.availableToPromise ?? product.available ?? 100);

    setItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        const next = [...prev];
        const nextQty = Math.min(maxAvail, next[idx].quantity + defaultQty);
        next[idx] = { ...next[idx], quantity: nextQty };
        return next;
      }
      return [
        ...prev.slice(0, 39),
        {
          productId: product.id,
          businessId,
          supplierOwnerUid: product.ownerUid || producer?.createdBy,
          businessName,
          name: product.name,
          nameHi: product.nameHi,
          category: product.category,
          district: product.district,
          unitPriceInr: product.priceInr,
          leadDays: product.leadDays,
          moq: product.minimumOrderQuantity ?? 1,
          maxQty: product.maximumOrderQuantity,
          available: maxAvail,
          quantity: Math.min(maxAvail, Math.max(1, defaultQty)),
          isLiveListing: isLive,
          imageUrl: product.imageUrl,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((productId: string, qty: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const max = item.maxQty && item.maxQty > 0 ? Math.min(item.available, item.maxQty) : item.available;
        return { ...item, quantity: Math.max(1, Math.min(Math.max(1, max), Math.round(qty) || 1)) };
      }),
    );
  }, []);

  const removeProduct = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearDraft = useCallback(() => {
    setItems([]);
    setOpen(false);
  }, []);

  const hasProduct = useCallback(
    (productId: string) => items.some((item) => item.productId === productId),
    [items],
  );

  const summary = useMemo(() => summarizeMultiSupplierDraft(items), [items]);

  const value = useMemo<MultiSupplierCartContextValue>(
    () => ({
      items,
      summary,
      isOpen,
      setOpen,
      addProduct,
      updateQuantity,
      removeProduct,
      clearDraft,
      hasProduct,
    }),
    [items, summary, isOpen, addProduct, updateQuantity, removeProduct, clearDraft, hasProduct],
  );

  return (
    <MultiSupplierCartContext.Provider value={value}>
      {children}
    </MultiSupplierCartContext.Provider>
  );
}

export function useMultiSupplierCart(): MultiSupplierCartContextValue {
  const ctx = useContext(MultiSupplierCartContext);
  if (!ctx) throw new Error('useMultiSupplierCart must be used within MultiSupplierCartProvider');
  return ctx;
}
