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
import { auth, googleProvider } from '../lib/firebase';
import { fetchUserProfile, recordUserLogin, updateUserPreferences } from '../lib/userService';
import type { UserProfile, UserRole } from '../types/catalog';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  profileLoading: boolean;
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
    district?: string;
    preferredLang: 'en' | 'hi';
  }) => Promise<void>;
  saveProfile: (updates: {
    displayName: string;
    role: UserRole;
    district?: string;
    preferredLang: 'en' | 'hi';
  }) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);
      try {
        const existing = await fetchUserProfile(user.uid);
        setProfile(existing);
      } catch {
        // Error already logged by handleFirestoreError; keep firebaseUser active
        setProfile(null);
      } finally {
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async (preferredLang: 'en' | 'hi') => {
    const credential = await signInWithPopup(auth, googleProvider);
    const saved = await recordUserLogin(credential.user, {
      provider: 'google.com',
      preferredLang,
    });
    setProfile(saved);
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string, preferredLang: 'en' | 'hi') => {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const saved = await recordUserLogin(credential.user, {
        provider: 'password',
        preferredLang,
      });
      setProfile(saved);
    },
    [],
  );

  const signUpWithEmail = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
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
        district: input.district,
        preferredLang: input.preferredLang,
        provider: 'password',
      });
      setProfile(saved);
      try {
        await sendEmailVerification(credential.user);
      } catch {
        // Non-blocking if email dispatch rate-limited
      }
    },
    [],
  );

  const saveProfile = useCallback(
    async (updates: {
      displayName: string;
      role: UserRole;
      district?: string;
      preferredLang: 'en' | 'hi';
    }) => {
      if (!profile) {
        return;
      }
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
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      firebaseUser,
      profile,
      profileLoading,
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
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
