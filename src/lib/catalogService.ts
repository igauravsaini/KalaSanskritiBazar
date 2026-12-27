import { signInWithPopup } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { SEED_PRODUCERS, SEED_PRODUCTS } from '../data/seedData';
import type { CatalogSnapshot, Producer, Product } from '../types/catalog';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export async function fetchCatalogFromFirestore(): Promise<CatalogSnapshot> {
  const producersPath = 'producers';
  const productsPath = 'products';
  try {
    const producersQuery = query(
      collection(db, producersPath),
      where('isSampleData', '==', true),
      limit(50),
    );
    const productsQuery = query(
      collection(db, productsPath),
      where('isSampleData', '==', true),
      limit(50),
    );

    const [producersSnap, productsSnap] = await Promise.all([
      getDocs(producersQuery),
      getDocs(productsQuery),
    ]);

    const producers: Producer[] = producersSnap.docs.map((snap) => {
      const data = snap.data();
      return {
        id: snap.id,
        name: String(data.name),
        nameHi: String(data.nameHi),
        district: data.district,
        craft: data.craft,
        verification: data.verification,
        rating: Number(data.rating),
        isSampleData: Boolean(data.isSampleData),
        createdBy: String(data.createdBy),
      };
    });

    const products: Product[] = productsSnap.docs.map((snap) => {
      const data = snap.data();
      return {
        id: snap.id,
        producerId: String(data.producerId),
        name: String(data.name),
        nameHi: String(data.nameHi),
        category: data.category,
        district: data.district,
        priceInr: Number(data.priceInr),
        leadDays: Number(data.leadDays),
        available: Number(data.available),
        capacityUpdatedAt: timestampToIso(data.capacityUpdatedAt),
        imageUrl: String(data.imageUrl ?? ''),
        story: String(data.story),
        storyHi: String(data.storyHi),
        isSampleData: Boolean(data.isSampleData),
        createdBy: String(data.createdBy),
      };
    });

    if (products.length === 0) {
      return { producers: [], products: [], source: 'empty' };
    }

    return { producers, products, source: 'firestore' };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, productsPath);
  }
}

export async function seedSampleCatalog(): Promise<'seeded' | 'already_seeded'> {
  const seedMetaRef = doc(db, 'meta', 'seed_v2');
  try {
    const existingSeed = await getDoc(seedMetaRef);
    if (existingSeed.exists()) {
      return 'already_seeded';
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'meta/seed_v2');
  }

  let currentUser = auth.currentUser;
  if (!currentUser) {
    const credential = await signInWithPopup(auth, googleProvider);
    currentUser = credential.user;
  }

  const uid = currentUser.uid;

  // Fetch existing deterministic IDs so re-seeding after v1 adds only missing records
  const [existingProducersSnap, existingProductsSnap] = await Promise.all([
    getDocs(query(collection(db, 'producers'), where('isSampleData', '==', true), limit(50))),
    getDocs(query(collection(db, 'products'), where('isSampleData', '==', true), limit(50))),
  ]);

  const existingProducerIds = new Set(existingProducersSnap.docs.map((d) => d.id));
  const existingProductIds = new Set(existingProductsSnap.docs.map((d) => d.id));

  const batch = writeBatch(db);

  for (const producer of SEED_PRODUCERS) {
    if (existingProducerIds.has(producer.id)) continue;
    const { id, ...fields } = producer;
    batch.set(doc(db, 'producers', id), {
      ...fields,
      createdBy: uid,
    });
  }

  for (const product of SEED_PRODUCTS) {
    if (existingProductIds.has(product.id)) continue;
    const { id, capacityUpdatedAt: _ignored, ...fields } = product;
    batch.set(doc(db, 'products', id), {
      ...fields,
      capacityUpdatedAt: serverTimestamp(),
      createdBy: uid,
    });
  }

  batch.set(seedMetaRef, {
    version: 2,
    producerCount: SEED_PRODUCERS.length,
    productCount: SEED_PRODUCTS.length,
    seededBy: uid,
    seededAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return 'seeded';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seed_v2');
  }
}
