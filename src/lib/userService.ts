import type { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import type { UserProfile, UserRole } from '../types/catalog';
import type { AccountCapability } from '../types/marketplace';
import { db, handleFirestoreError, OperationType } from './firebase';

const VALID_CAPABILITIES = new Set<AccountCapability>([
  'consumer',
  'business_buyer',
  'artisan',
  'manufacturer',
  'wholesaler',
  'distributor',
  'retailer',
  'cooperative',
  'exporter',
]);

// Initial bootstrapped admin email (verified strictly via emailVerified === true and firestore.rules)
export const BOOTSTRAP_ADMIN_EMAIL = 'hurtgamers38@gmail.com';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  return new Date().toISOString();
}

export function normalizeCapabilities(raw: unknown, fallbackRole: UserRole): AccountCapability[] {
  if (Array.isArray(raw)) {
    const cleaned = Array.from(
      new Set(
        raw.filter(
          (item): item is AccountCapability =>
            typeof item === 'string' && VALID_CAPABILITIES.has(item as AccountCapability),
        ),
      ),
    ).slice(0, 9);
    if (cleaned.length > 0) return cleaned;
  }
  return fallbackRole === 'artisan' ? ['artisan', 'consumer'] : ['consumer'];
}

export function deriveLegacyRole(capabilities: AccountCapability[]): UserRole {
  const sellerCaps: AccountCapability[] = [
    'artisan',
    'manufacturer',
    'wholesaler',
    'distributor',
    'retailer',
    'cooperative',
    'exporter',
  ];
  return capabilities.some((c) => sellerCaps.includes(c)) ? 'artisan' : 'buyer';
}

export async function checkIsAdminUser(firebaseUser: User | null): Promise<boolean> {
  if (!firebaseUser) return false;
  if (
    firebaseUser.emailVerified &&
    (firebaseUser.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL
  ) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const legacyRole: UserRole = data.role === 'artisan' ? 'artisan' : 'buyer';
    const capabilities = normalizeCapabilities(data.capabilities, legacyRole);
    return {
      uid: String(data.uid),
      displayName: String(data.displayName),
      email: String(data.email),
      phone: typeof data.phone === 'string' && data.phone ? data.phone : undefined,
      provider: data.provider === 'google.com' ? 'google.com' : 'password',
      role: legacyRole,
      capabilities,
      businessIds: Array.isArray(data.businessIds)
        ? data.businessIds.filter((s): s is string => typeof s === 'string').slice(0, 20)
        : [],
      onboardingStatus: data.onboardingStatus === 'complete' ? 'complete' : 'incomplete',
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
    capabilities?: AccountCapability[];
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
  const fallbackName = safeEmail.includes('@') ? safeEmail.split('@')[0] : 'KSB Member';
  const safeName = (
    options?.displayName?.trim() ||
    firebaseUser.displayName?.trim() ||
    fallbackName
  ).slice(0, 120);

  const safeLang = options?.preferredLang === 'hi' ? 'hi' : 'en';
  const initialRole: UserRole = options?.role === 'artisan' ? 'artisan' : 'buyer';
  const initialCaps = options?.capabilities
    ? normalizeCapabilities(options.capabilities, initialRole)
    : normalizeCapabilities(undefined, initialRole);
  const derivedRole = deriveLegacyRole(initialCaps);
  const safeDistrict = options?.district?.trim().slice(0, 64) || '';

  try {
    const existingSnap = await getDoc(userRef);

    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: safeName,
        email: safeEmail,
        provider: detectedProvider,
        role: derivedRole,
        capabilities: initialCaps,
        onboardingStatus: 'incomplete',
        preferredLang: safeLang,
        ...(safeDistrict ? { district: safeDistrict } : {}),
        loginCount: 1,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      const nextCount = Number(existingData.loginCount || 1) + 1;
      const existingRole: UserRole = existingData.role === 'artisan' ? 'artisan' : 'buyer';
      const nextCaps = options?.capabilities
        ? normalizeCapabilities(options.capabilities, derivedRole)
        : normalizeCapabilities(existingData.capabilities, existingRole);
      await updateDoc(userRef, {
        displayName: options?.displayName?.trim()
          ? safeName
          : String(existingData.displayName || safeName),
        email: safeEmail || String(existingData.email || ''),
        provider: detectedProvider,
        role: deriveLegacyRole(nextCaps),
        capabilities: nextCaps,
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
    role?: UserRole;
    capabilities?: AccountCapability[];
    phone?: string;
    district?: string;
    preferredLang: 'en' | 'hi';
  },
): Promise<UserProfile> {
  const path = `users/${current.uid}`;
  const userRef = doc(db, 'users', current.uid);
  const safeName = updates.displayName.trim().slice(0, 120) || current.displayName;
  const safeDistrict = updates.district?.trim().slice(0, 64) || '';
  const safePhone = updates.phone?.trim().slice(0, 24) || '';
  const nextCaps = updates.capabilities
    ? normalizeCapabilities(updates.capabilities, updates.role ?? current.role)
    : normalizeCapabilities(current.capabilities, updates.role ?? current.role);
  const nextRole = deriveLegacyRole(nextCaps);

  try {
    await updateDoc(userRef, {
      displayName: safeName,
      email: current.email,
      provider: current.provider,
      role: nextRole,
      capabilities: nextCaps,
      ...(safePhone ? { phone: safePhone } : {}),
      preferredLang: updates.preferredLang,
      district: safeDistrict || null,
      loginCount: current.loginCount,
      lastLoginAt: serverTimestamp(),
    });
    const refreshed = await fetchUserProfile(current.uid);
    if (!refreshed) throw new Error('Could not refresh profile.');
    return refreshed;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
