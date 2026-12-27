import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { useCatalog } from './CatalogContext';
import { db } from '../lib/firebase';
import type { Product } from '../types/catalog';

const LOCAL_STORAGE_KEY = 'ksb_saved_ids_v1';
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

interface SavedContextValue {
  savedIds: string[];
  savedProducts: Product[];
  isSaved: (productId: string) => boolean;
  toggleSaved: (productId: string) => Promise<void>;
  removeSaved: (productId: string) => Promise<void>;
  syncing: boolean;
  syncedToFirestore: boolean;
}

const SavedContext = createContext<SavedContextValue | null>(null);

function readLocalSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && VALID_ID_RE.test(id));
  } catch {
    return [];
  }
}

function writeLocalSavedIds(ids: string[]) {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export function SavedProvider({ children }: { children: ReactNode }) {
  const { authReady, firebaseUser } = useAuth();
  const { products } = useCatalog();
  const [savedIds, setSavedIds] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readLocalSavedIds() : [],
  );
  const [syncing, setSyncing] = useState(false);
  const [syncedToFirestore, setSyncedToFirestore] = useState(false);

  // Sync from Firestore when signed in
  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      setSyncedToFirestore(false);
      setSavedIds(readLocalSavedIds());
      return;
    }

    let cancelled = false;
    setSyncing(true);
    const colRef = collection(db, 'users', firebaseUser.uid, 'savedItems');
    getDocs(colRef)
      .then((snap) => {
        if (cancelled) return;
        const remoteIds: string[] = [];
        snap.forEach((docSnap) => {
          if (VALID_ID_RE.test(docSnap.id)) remoteIds.push(docSnap.id);
        });
        const localIds = readLocalSavedIds();
        const merged = Array.from(new Set([...remoteIds, ...localIds]));
        setSavedIds(merged);
        writeLocalSavedIds(merged);
        setSyncedToFirestore(true);

        // Gently push any guest-saved items up to Firestore
        const toPush = localIds.filter((id) => !remoteIds.includes(id));
        if (toPush.length > 0) {
          void Promise.allSettled(
            toPush.map((id) =>
              setDoc(doc(db, 'users', firebaseUser.uid, 'savedItems', id), {
                productId: id,
                savedAt: serverTimestamp(),
              }),
            ),
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSyncedToFirestore(false);
        }
      })
      .finally(() => {
        if (!cancelled) setSyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  const toggleSaved = useCallback(
    async (productId: string) => {
      if (!VALID_ID_RE.test(productId)) return;
      const alreadySaved = savedIds.includes(productId);
      const next = alreadySaved
        ? savedIds.filter((id) => id !== productId)
        : [productId, ...savedIds];

      setSavedIds(next);
      writeLocalSavedIds(next);

      if (firebaseUser) {
        try {
          const itemRef = doc(db, 'users', firebaseUser.uid, 'savedItems', productId);
          if (alreadySaved) {
            await deleteDoc(itemRef);
          } else {
            await setDoc(itemRef, {
              productId,
              savedAt: serverTimestamp(),
            });
          }
          setSyncedToFirestore(true);
        } catch {
          // Keep optimistic localStorage state cleanly if Firestore rules haven't propagated yet
        }
      }
    },
    [firebaseUser, savedIds],
  );

  const removeSaved = useCallback(
    async (productId: string) => {
      const next = savedIds.filter((id) => id !== productId);
      setSavedIds(next);
      writeLocalSavedIds(next);
      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'users', firebaseUser.uid, 'savedItems', productId));
        } catch {
          // Ignore silent fallback
        }
      }
    },
    [firebaseUser, savedIds],
  );

  const isSaved = useCallback(
    (productId: string) => savedIds.includes(productId),
    [savedIds],
  );

  const savedProducts = useMemo(() => {
    if (savedIds.length === 0) return [];
    const map = new Map(products.map((p) => [p.id, p]));
    return savedIds.map((id) => map.get(id)).filter((p): p is Product => Boolean(p));
  }, [products, savedIds]);

  const value = useMemo<SavedContextValue>(
    () => ({
      savedIds,
      savedProducts,
      isSaved,
      toggleSaved,
      removeSaved,
      syncing,
      syncedToFirestore,
    }),
    [savedIds, savedProducts, isSaved, toggleSaved, removeSaved, syncing, syncedToFirestore],
  );

  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved(): SavedContextValue {
  const ctx = useContext(SavedContext);
  if (!ctx) {
    throw new Error('useSaved must be used within SavedProvider');
  }
  return ctx;
}
