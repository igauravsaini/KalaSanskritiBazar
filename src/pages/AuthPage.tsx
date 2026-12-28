import { useEffect, useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  MailCheck,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatShortDate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { Link } from '../lib/router';
import type { UserRole } from '../types/catalog';

function formatAuthError(err: unknown, fallback: string, emailDisabledHint: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return emailDisabledHint;
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Incorrect email or password. Please check and try again.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'No account found for this email. Switch to Create account.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'This email already has an account. Please sign in instead.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before finishing.';
  }
  return fallback || raw;
}

export function AuthPage() {
  const { lang, t } = useLanguage();
  const {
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
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>('buyer');
  const [district, setDistrict] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Editable signed-in profile state
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('buyer');
  const [editDistrict, setEditDistrict] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditName(profile.displayName);
      setEditRole(profile.role);
      setEditDistrict(profile.district ?? '');
    }
  }, [profile]);

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await signInWithGoogle(lang);
    } catch (err) {
      setErrorMsg(formatAuthError(err, 'Google sign-in failed.', t.authEmailDisabledHint));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password should be at least 6 characters long.');
      return;
    }
    if (mode === 'signup' && name.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password, lang);
      } else {
        await signUpWithEmail({
          name,
          email,
          password,
          role,
          district,
          preferredLang: lang,
        });
      }
      setPassword('');
    } catch (err) {
      setErrorMsg(formatAuthError(err, 'Sign-in failed.', t.authEmailDisabledHint));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await saveProfile({
        displayName: editName,
        role: editRole,
        district: editDistrict,
        preferredLang: lang,
      });
      setNoticeMsg(t.authSavedSuccess);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResendVerify = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await resendVerification();
      setNoticeMsg(t.authVerifySent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send email.');
    }
  };

  const handleLogout = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    await logout();
  };

  if (!authReady || profileLoading) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 pt-8 sm:pt-12" aria-busy="true">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-8 space-y-5 animate-pulse">
          <div className="space-y-2">
            <div className="h-8 w-2/3 bg-[#ECE4D6]" />
            <div className="h-4 w-full bg-[#ECE4D6]" />
          </div>
          <div className="h-12 w-full bg-[#ECE4D6]" />
          <div className="h-12 w-full bg-[#ECE4D6]" />
          <div className="h-12 w-full bg-[#ECE4D6]" />
          <div className="h-[52px] w-full bg-[#ECE4D6]" />
        </div>
      </div>
    );
  }

  // Signed-in Account View
  if (firebaseUser) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-5">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#ECE4D6] pb-5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-sm bg-[#ECE4D6] flex items-center justify-center shrink-0">
                <UserCircle2 className="w-7 h-7 text-[#1E2852]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18] truncate">
                  {profile?.displayName || firebaseUser.displayName || t.authProfileTitle}
                </h1>
                <p className="text-sm text-[#635A50] truncate">{firebaseUser.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[48px] px-4 rounded-sm border border-[#DDD2C0] hover:border-[#9E2F26] hover:text-[#9E2F26] text-[#1F1B18] text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{t.authSignOut}</span>
            </button>
          </div>

          <StatusText tone="success" label={t.authProfileSaved} />

          {!firebaseUser.emailVerified && (
            <div className="bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm p-4 space-y-2.5">
              <p className="text-sm text-[#1F1B18] flex items-start gap-2">
                <MailCheck className="w-5 h-5 text-[#1E2852] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t.authEmailUnverifiedNote}</span>
              </p>
              <button
                type="button"
                onClick={() => void handleResendVerify()}
                className="min-h-[44px] px-4 rounded-sm border border-[#1E2852] text-[#1E2852] text-sm font-semibold hover:bg-[#1E2852] hover:text-white cursor-pointer transition-colors"
              >
                {t.authSendVerifyButton}
              </button>
            </div>
          )}

          {/* Account metadata strip */}
          {profile && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-[#ECE4D6] text-sm">
              <div>
                <p className="text-xs text-[#635A50]">{t.authProviderLabel}</p>
                <p className="font-semibold text-[#1F1B18] mt-0.5">
                  {profile.provider === 'google.com' ? t.authProviderGoogle : t.authProviderEmail}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#635A50]">{t.authMemberSince}</p>
                <p className="font-semibold text-[#1F1B18] mt-0.5 tabular-nums">
                  {formatShortDate(profile.createdAt, lang)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#635A50]">{t.authLastLogin}</p>
                <p className="font-semibold text-[#1F1B18] mt-0.5 tabular-nums">
                  {formatShortDate(profile.lastLoginAt, lang)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#635A50]">{t.authLoginCount}</p>
                <p className="font-semibold text-[#1F1B18] mt-0.5 tabular-nums">
                  {profile.loginCount}
                </p>
              </div>
            </div>
          )}

          {/* Editable Preferences */}
          {profile && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label htmlFor="profile-name" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                  {t.authNameLabel}
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-role" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                    {t.authRoleLabel}
                  </label>
                  <select
                    id="profile-role"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value === 'artisan' ? 'artisan' : 'buyer')}
                    className="w-full min-h-[48px] px-3.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
                  >
                    <option value="buyer">{t.authRoleBuyer}</option>
                    <option value="artisan">{t.authRoleArtisan}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="profile-district" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                    {t.authDistrictLabel} ({t.authDistrictOptional})
                  </label>
                  <select
                    id="profile-district"
                    value={editDistrict}
                    onChange={(e) => setEditDistrict(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
                  >
                    <option value="">—</option>
                    {ALL_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {getDistrictLabel(d, lang, DISTRICT_HINDI_MAP)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {errorMsg && <StatusText tone="error" label={errorMsg} className="break-words" />}
              {noticeMsg && <StatusText tone="success" label={noticeMsg} />}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="min-h-[48px] px-6 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] disabled:opacity-60 text-[#FAF7F1] text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {savingProfile && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{t.authSaveProfile}</span>
                </button>
                <Link
                  to="/products"
                  className="min-h-[48px] px-4 text-[#1E2852] font-semibold hover:underline inline-flex items-center"
                >
                  {t.heroSecondaryCta}
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Signed-out Login / Create Account View
  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
      <div className="bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18] leading-tight [text-wrap:balance]">
            {t.authTitle}
          </h1>
          <p className="text-sm sm:text-[15px] text-[#635A50] leading-relaxed">{t.authSubtitle}</p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg(null);
            }}
            className={`min-h-[44px] rounded-md text-sm font-semibold cursor-pointer transition-colors ${
              mode === 'signin'
                ? 'bg-[#FAF7F1] text-[#1E2852] border border-[#DDD2C0]'
                : 'text-[#635A50] hover:text-[#1F1B18]'
            }`}
          >
            {t.authTabSignIn}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
            }}
            className={`min-h-[44px] rounded-md text-sm font-semibold cursor-pointer transition-colors ${
              mode === 'signup'
                ? 'bg-[#FAF7F1] text-[#1E2852] border border-[#DDD2C0]'
                : 'text-[#635A50] hover:text-[#1F1B18]'
            }`}
          >
            {t.authTabSignUp}
          </button>
        </div>

        {/* Google One-Tap Sign-In */}
        <button
          type="button"
          onClick={() => void handleGoogle()}
          disabled={busy}
          className="w-full min-h-[52px] px-4 rounded-sm bg-[#FAF7F1] border border-[#1F1B18]/30 hover:border-[#1E2852] hover:bg-[#F6F1E7] disabled:opacity-60 text-[#1F1B18] text-base font-semibold inline-flex items-center justify-center gap-3 cursor-pointer transition-colors"
        >
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.1A12 12 0 0 0 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.37-2.29v-3.1H1.26A12 12 0 0 0 0 12c0 1.94.46 3.77 1.26 5.39l4.01-3.1z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.61l4.01 3.1c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          <span>{t.authGoogleButton}</span>
        </button>

        {/* Divider */}
        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-[#DDD2C0]" />
          <span className="px-3 text-xs font-medium text-[#635A50]">{t.authOrDivider}</span>
          <div className="flex-1 border-t border-[#DDD2C0]" />
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label htmlFor="auth-name" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                  {t.authNameLabel}
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.authNamePlaceholder}
                  className="w-full min-h-[48px] px-3.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] placeholder:text-[#635A50] focus:outline-2 focus:outline-[#1E2852]"
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                  {t.authRoleLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('buyer')}
                    className={`min-h-[48px] px-3 rounded-sm border text-sm font-semibold cursor-pointer transition-colors ${
                      role === 'buyer'
                        ? 'bg-[#1E2852] text-white border-[#1E2852]'
                        : 'bg-[#FAF7F1] text-[#1F1B18] border-[#DDD2C0] hover:border-[#1E2852]'
                    }`}
                  >
                    {t.authRoleBuyer}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('artisan')}
                    className={`min-h-[48px] px-3 rounded-sm border text-sm font-semibold cursor-pointer transition-colors ${
                      role === 'artisan'
                        ? 'bg-[#1E2852] text-white border-[#1E2852]'
                        : 'bg-[#FAF7F1] text-[#1F1B18] border-[#DDD2C0] hover:border-[#1E2852]'
                    }`}
                  >
                    {t.authRoleArtisan}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="auth-district" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                  {t.authDistrictLabel} ({t.authDistrictOptional})
                </label>
                <select
                  id="auth-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
                >
                  <option value="">—</option>
                  {ALL_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {getDistrictLabel(d, lang, DISTRICT_HINDI_MAP)}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
              {t.authEmailLabel}
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.authEmailPlaceholder}
              className="w-full min-h-[48px] px-3.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] placeholder:text-[#635A50] focus:outline-2 focus:outline-[#1E2852]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
              {t.authPasswordLabel}
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.authPasswordPlaceholder}
                className="w-full min-h-[48px] pl-3.5 pr-12 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] placeholder:text-[#635A50] focus:outline-2 focus:outline-[#1E2852]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-0 top-0 bottom-0 w-12 inline-flex items-center justify-center text-[#635A50] hover:text-[#1F1B18] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Eye className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {errorMsg && <StatusText tone="error" label={errorMsg} className="break-words leading-snug" />}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[52px] px-5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] disabled:opacity-60 text-[#FAF7F1] text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
            <span>
              {busy
                ? t.authBusy
                : mode === 'signin'
                  ? t.authSubmitSignIn
                  : t.authSubmitSignUp}
            </span>
          </button>
        </form>

        <p className="text-xs text-[#635A50] leading-relaxed flex items-start gap-2 pt-2 border-t border-[#ECE4D6]">
          <ShieldCheck className="w-4 h-4 text-[#1E2852] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{t.authTrustNote}</span>
        </p>
      </div>
    </div>
  );
}
