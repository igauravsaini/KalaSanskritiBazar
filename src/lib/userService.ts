import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import type { UserProfile, UserRole } from '../types/catalog';
import { db, handleFirestoreError, OperationType } from './firebase';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    return {
      uid: String(data.uid),
      displayName: String(data.displayName),
      email: String(data.email),
      provider: data.provider === 'google.com' ? 'google.com' : 'password',
      role: data.role === 'artisan' ? 'artisan' : 'buyer',
      preferredLang: data.preferredLang === 'hi' ? 'hi' : 'en',
      district: typeof data.district === 'string' && data.district ? data.district : undefined,
      loginCount: Number(data.loginCount || 1),
      createdAt: toIso(data.createdAt),
      lastLoginAt: toIso(data.lastLoginAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function recordUserLogin(
  firebaseUser: User,
  options?: {
    displayName?: string;
    role?: UserRole;
    district?: string;
    preferredLang?: 'en' | 'hi';
    provider?: 'google.com' | 'password';
  },
): Promise<UserProfile> {
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;

  const detectedProvider: 'google.com' | 'password' =
    options?.provider ??
    (firebaseUser.providerData.some((p) => p.providerId === 'google.com')
      ? 'google.com'
      : 'password');

  const safeEmail = (firebaseUser.email || '').trim().slice(0, 180);
  const fallbackName = safeEmail.includes('@') ? safeEmail.split('@')[0] : 'Artisan Member';
  const safeName = (
    options?.displayName?.trim() ||
    firebaseUser.displayName?.trim() ||
    fallbackName
  ).slice(0, 120);

  const safeLang = options?.preferredLang === 'hi' ? 'hi' : 'en';
  const safeRole: UserRole = options?.role === 'artisan' ? 'artisan' : 'buyer';
  const safeDistrict = options?.district?.trim().slice(0, 64) || '';

  try {
    const existingSnap = await getDoc(userRef);

    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: safeName,
        email: safeEmail,
        provider: detectedProvider,
        role: safeRole,
        preferredLang: safeLang,
        ...(safeDistrict ? { district: safeDistrict } : {}),
        loginCount: 1,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      const nextCount = Number(existingData.loginCount || 1) + 1;
      await updateDoc(userRef, {
        displayName: options?.displayName?.trim()
          ? safeName
          : String(existingData.displayName || safeName),
        email: safeEmail || String(existingData.email || ''),
        provider: detectedProvider,
        role: options?.role ?? (existingData.role === 'artisan' ? 'artisan' : 'buyer'),
        preferredLang: options?.preferredLang ?? (existingData.preferredLang === 'hi' ? 'hi' : 'en'),
        ...(safeDistrict
          ? { district: safeDistrict }
          : existingData.district
            ? { district: String(existingData.district) }
            : {}),
        loginCount: nextCount,
        lastLoginAt: serverTimestamp(),
      });
    }

    const refreshed = await fetchUserProfile(uid);
    if (!refreshed) {
      throw new Error('Could not load saved profile after sign-in.');
    }
    return refreshed;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  current: UserProfile,
  updates: {
    displayName: string;
    role: UserRole;
    district?: string;
    preferredLang: 'en' | 'hi';
  },
): Promise<UserProfile> {
  const path = `users/${current.uid}`;
  const userRef = doc(db, 'users', current.uid);
  const safeName = updates.displayName.trim().slice(0, 120) || current.displayName;
  const safeDistrict = updates.district?.trim().slice(0, 64) || '';

  try {
    await updateDoc(userRef, {
      displayName: safeName,
      email: current.email,
      provider: current.provider,
      role: updates.role,
      preferredLang: updates.preferredLang,
      district: safeDistrict || null,
      loginCount: current.loginCount,
      lastLoginAt: serverTimestamp(),
    });
    const refreshed = await fetchUserProfile(current.uid);
    if (!refreshed) {
      throw new Error('Could not refresh profile.');
    }
    return refreshed;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
