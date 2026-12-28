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
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { hasProducerCapability } from '../lib/businessPostService';
import { fetchBusinessesByOwner } from '../lib/businessService';
import { auth, googleProvider } from '../lib/firebase';
import { fetchUserNotifications } from '../lib/marketplaceService';
import {
  checkIsAdminUser,
  fetchUserProfile,
  recordUserLogin,
  updateUserPreferences,
} from '../lib/userService';
import type { UserProfile, UserRole } from '../types/catalog';
import type { AccountCapability, BusinessPublicProfile } from '../types/marketplace';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  profileLoading: boolean;
  isAdmin: boolean;
  userBusinesses: BusinessPublicProfile[];
  activeBusinessId: string | null;
  activeBusiness: BusinessPublicProfile | null;
  setActiveBusinessId: (businessId: string) => void;
  hasProducerAccess: boolean;
  unreadNotifications: number;
  refreshBusinesses: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  signInWithGoogle: (preferredLang: 'en' | 'hi') => Promise<void>;
  signInWithEmail: (
    email: string,
    password: string,
    preferredLang: 'en' | 'hi',
  ) => Promise<void>;
  signUpWithEmail: (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    capabilities?: AccountCapability[];
    district?: string;
    preferredLang: 'en' | 'hi';
  }) => Promise<void>;
  saveProfile: (updates: {
    displayName: string;
    role?: UserRole;
    capabilities?: AccountCapability[];
    phone?: string;
    district?: string;
    preferredLang: 'en' | 'hi';
  }) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredBusinessId(uid: string): string | null {
  try {
    return window.localStorage.getItem(`ksb:activeBusiness:${uid}`);
  } catch {
    return null;
  }
}

function writeStoredBusinessId(uid: string, businessId: string | null): void {
  try {
    if (businessId) window.localStorage.setItem(`ksb:activeBusiness:${uid}`, businessId);
    else window.localStorage.removeItem(`ksb:activeBusiness:${uid}`);
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userBusinesses, setUserBusinesses] = useState<BusinessPublicProfile[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const syncSelectedBusiness = useCallback((uid: string | null, businesses: BusinessPublicProfile[]) => {
    if (!uid || businesses.length === 0) {
      setSelectedBusinessId(null);
      return;
    }
    const stored = readStoredBusinessId(uid);
    const validStored = stored && businesses.some((b) => b.businessId === stored) ? stored : null;
    const nextId = validStored ?? businesses[0].businessId;
    setSelectedBusinessId(nextId);
    writeStoredBusinessId(uid, nextId);
  }, []);

  const setActiveBusinessId = useCallback(
    (businessId: string) => {
      if (!firebaseUser) return;
      if (!userBusinesses.some((b) => b.businessId === businessId)) return;
      setSelectedBusinessId(businessId);
      writeStoredBusinessId(firebaseUser.uid, businessId);
    },
    [firebaseUser, userBusinesses],
  );

  const loadUserExtras = useCallback(
    async (user: User | null) => {
      if (!user) {
        setIsAdmin(false);
        setUserBusinesses([]);
        setSelectedBusinessId(null);
        setUnreadNotifications(0);
        return;
      }
      const [adminFlag, businesses, notifications] = await Promise.all([
        checkIsAdminUser(user).catch(() => false),
        fetchBusinessesByOwner(user.uid).catch(() => []),
        fetchUserNotifications(user.uid).catch(() => []),
      ]);
      setIsAdmin(adminFlag);
      setUserBusinesses(businesses);
      syncSelectedBusiness(user.uid, businesses);
      setUnreadNotifications(notifications.filter((n) => !n.read).length);
    },
    [syncSelectedBusiness],
  );

  const refreshBusinesses = useCallback(async () => {
    if (!auth.currentUser) {
      setUserBusinesses([]);
      setSelectedBusinessId(null);
      return;
    }
    const list = await fetchBusinessesByOwner(auth.currentUser.uid).catch(() => []);
    setUserBusinesses(list);
    syncSelectedBusiness(auth.currentUser.uid, list);
  }, [syncSelectedBusiness]);

  const refreshNotifications = useCallback(async () => {
    if (!auth.currentUser) {
      setUnreadNotifications(0);
      return;
    }
    const list = await fetchUserNotifications(auth.currentUser.uid).catch(() => []);
    setUnreadNotifications(list.filter((n) => !n.read).length);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setProfile(null);
        setProfileLoading(false);
        await loadUserExtras(null);
        return;
      }

      setProfileLoading(true);
      try {
        const [existing] = await Promise.all([
          fetchUserProfile(user.uid),
          loadUserExtras(user),
        ]);
        setProfile(existing);
      } catch {
        setProfile(null);
      } finally {
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, [loadUserExtras]);

  const signInWithGoogle = useCallback(
    async (preferredLang: 'en' | 'hi') => {
      const credential = await signInWithPopup(auth, googleProvider);
      const saved = await recordUserLogin(credential.user, {
        provider: 'google.com',
        preferredLang,
      });
      setProfile(saved);
      await loadUserExtras(credential.user);
    },
    [loadUserExtras],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string, preferredLang: 'en' | 'hi') => {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const saved = await recordUserLogin(credential.user, {
        provider: 'password',
        preferredLang,
      });
      setProfile(saved);
      await loadUserExtras(credential.user);
    },
    [loadUserExtras],
  );

  const signUpWithEmail = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
      capabilities?: AccountCapability[];
      district?: string;
      preferredLang: 'en' | 'hi';
    }) => {
      const credential = await createUserWithEmailAndPassword(
        auth,
        input.email.trim(),
        input.password,
      );
      await updateProfile(credential.user, { displayName: input.name.trim() });
      const saved = await recordUserLogin(credential.user, {
        displayName: input.name.trim(),
        role: input.role,
        capabilities: input.capabilities,
        district: input.district,
        preferredLang: input.preferredLang,
        provider: 'password',
      });
      setProfile(saved);
      await loadUserExtras(credential.user);
      try {
        await sendEmailVerification(credential.user);
      } catch {
        // Non-blocking
      }
    },
    [loadUserExtras],
  );

  const saveProfile = useCallback(
    async (updates: {
      displayName: string;
      role?: UserRole;
      capabilities?: AccountCapability[];
      phone?: string;
      district?: string;
      preferredLang: 'en' | 'hi';
    }) => {
      if (!profile) return;
      const saved = await updateUserPreferences(profile, updates);
      setProfile(saved);
    },
    [profile],
  );

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdmin(false);
    setUserBusinesses([]);
    setSelectedBusinessId(null);
    setUnreadNotifications(0);
  }, []);

  const activeBusiness = useMemo(() => {
    if (userBusinesses.length === 0) return null;
    if (selectedBusinessId) {
      const found = userBusinesses.find((b) => b.businessId === selectedBusinessId);
      if (found) return found;
    }
    return userBusinesses[0];
  }, [userBusinesses, selectedBusinessId]);

  const hasProducerAccess = useMemo(
    () =>
      Boolean(
        firebaseUser &&
          (hasProducerCapability(profile?.capabilities, profile?.role) ||
            userBusinesses.length > 0 ||
            isAdmin),
      ),
    [firebaseUser, profile?.capabilities, profile?.role, userBusinesses.length, isAdmin],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      firebaseUser,
      profile,
      profileLoading,
      isAdmin,
      userBusinesses,
      activeBusinessId: activeBusiness?.businessId ?? null,
      activeBusiness,
      setActiveBusinessId,
      hasProducerAccess,
      unreadNotifications,
      refreshBusinesses,
      refreshNotifications,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      saveProfile,
      resendVerification,
      logout,
    }),
    [
      authReady,
      firebaseUser,
      profile,
      profileLoading,
      isAdmin,
      userBusinesses,
      activeBusiness,
      setActiveBusinessId,
      hasProducerAccess,
      unreadNotifications,
      refreshBusinesses,
      refreshNotifications,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      saveProfile,
      resendVerification,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
