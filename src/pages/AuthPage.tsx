import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Building2, Eye, EyeOff, Loader2, LogOut, MailCheck, ShieldCheck, ShoppingBag, UserCircle2 } from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatShortDate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { Link, useRouter } from '../lib/router';
import type { UserRole } from '../types/catalog';
import type { AccountCapability } from '../types/marketplace';

const CAPABILITY_OPTIONS: Array<{ id: AccountCapability; en: string; hi: string }> = [
  { id: 'consumer', en: 'Individual Buyer', hi: 'व्यक्तिगत खरीदार' },
  { id: 'business_buyer', en: 'Business / Bulk Buyer', hi: 'थोक / व्यावसायिक खरीदार' },
  { id: 'artisan', en: 'Artisan / Maker', hi: 'कारीगर' },
  { id: 'manufacturer', en: 'Manufacturer', hi: 'निर्माता' },
  { id: 'wholesaler', en: 'Wholesaler', hi: 'थोक व्यापारी' },
  { id: 'distributor', en: 'Distributor', hi: 'वितरक' },
  { id: 'retailer', en: 'Retailer', hi: 'खुदरा विक्रेता' },
  { id: 'cooperative', en: 'Cooperative / SHG', hi: 'सहकारी समिति / SHG' },
  { id: 'exporter', en: 'Exporter', hi: 'निर्यातक' },
];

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

export interface AuthPageProps {
  modeRoute?: 'chooser' | 'buyer' | 'producer';
}

export function AuthPage({ modeRoute = 'chooser' }: AuthPageProps) {
  const { lang, t } = useLanguage();
  const { navigate } = useRouter();
  const {
    authReady,
    firebaseUser,
    profile,
    profileLoading,
    isAdmin,
    userBusinesses,
    activeBusiness,
    activeBusinessId,
    setActiveBusinessId,
    hasProducerAccess,
    unreadNotifications,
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
  const [role, setRole] = useState<UserRole>(modeRoute === 'producer' ? 'artisan' : 'buyer');
  const [capabilities, setCapabilities] = useState<AccountCapability[]>(
    modeRoute === 'producer' ? ['artisan'] : ['consumer'],
  );
  const [district, setDistrict] = useState<string>('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (modeRoute === 'producer') {
      setRole('artisan');
      setCapabilities((prev) =>
        prev.some((c) => ['artisan', 'manufacturer', 'wholesaler', 'distributor', 'retailer', 'cooperative', 'exporter'].includes(c))
          ? prev
          : ['artisan'],
      );
    } else if (modeRoute === 'buyer') {
      setRole('buyer');
      setCapabilities((prev) =>
        prev.some((c) => ['consumer', 'business_buyer'].includes(c)) ? prev : ['consumer'],
      );
    }
  }, [modeRoute]);

  const redirectAfterLogin = () => {
    if (modeRoute === 'buyer') {
      navigate('/buyer/dashboard');
    } else if (modeRoute === 'producer') {
      navigate('/seller/dashboard');
    }
  };
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Editable signed-in profile state
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('buyer');
  const [editCapabilities, setEditCapabilities] = useState<AccountCapability[]>(['consumer']);
  const [editPhone, setEditPhone] = useState('');
  const [editDistrict, setEditDistrict] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const toggleCapability = (cap: AccountCapability, target: 'signup' | 'edit') => {
    const updater = (prev: AccountCapability[]) =>
      prev.includes(cap)
        ? prev.length > 1
          ? prev.filter((c) => c !== cap)
          : prev
        : [...prev, cap];
    if (target === 'signup') setCapabilities(updater);
    else setEditCapabilities(updater);
  };

  useEffect(() => {
    if (profile) {
      setEditName(profile.displayName);
      setEditRole(profile.role);
      setEditCapabilities(
        profile.capabilities && profile.capabilities.length > 0
          ? profile.capabilities
          : [profile.role === 'artisan' ? 'artisan' : 'consumer'],
      );
      setEditPhone(profile.phone ?? '');
      setEditDistrict(profile.district ?? '');
    }
  }, [profile]);

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await signInWithGoogle(lang);
      redirectAfterLogin();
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
        const derivedRole: UserRole = capabilities.some((c) =>
          ['artisan', 'manufacturer', 'wholesaler', 'distributor', 'retailer', 'cooperative', 'exporter'].includes(c),
        )
          ? 'artisan'
          : role;
        await signUpWithEmail({
          name,
          email,
          password,
          role: derivedRole,
          capabilities,
          district,
          preferredLang: lang,
        });
      }
      setPassword('');
      redirectAfterLogin();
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
        capabilities: editCapabilities,
        phone: editPhone.trim() || undefined,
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

              <div>
                <label htmlFor="profile-phone" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                  {lang === 'hi' ? 'फ़ोन नंबर (निजी, वैकल्पिक)' : 'Phone (private, optional)'}
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="w-full min-h-[48px] px-3.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-semibold text-[#1F1B18]">
                  {lang === 'hi' ? 'खाता भूमिकाएँ (एक या अधिक चुनें)' : 'Account Capabilities (select one or more)'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {CAPABILITY_OPTIONS.map((opt) => {
                    const active = editCapabilities.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleCapability(opt.id, 'edit')}
                        className={`min-h-[40px] px-3 text-xs font-medium border rounded-sm cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1E2852] text-[#FAF7F1] border-[#1E2852]'
                            : 'bg-[#F6F1E7] text-[#1F1B18] border-[#DDD2C0] hover:border-[#1E2852]'
                        }`}
                      >
                        {lang === 'hi' ? opt.hi : opt.en}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[#635A50]">
                  {lang === 'hi'
                    ? 'व्यवसाय सत्यापन के लिए पंजीकरण पूरा करें। एडमिन अधिकार स्वयं नहीं चुने जा सकते।'
                    : 'Business verification happens via Business Registration. Admin privileges cannot be self-assigned.'}
                </p>
              </div>

              {/* Business Profile & Selling Section directly inside Profile */}
              <div className="bg-[#F6F1E7] border border-[#DDD2C0] p-4 space-y-3 rounded-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#9E4B32]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[#1F1B18]">
                      {lang === 'hi' ? 'व्यवसाय प्रोफ़ाइल और बिक्री' : 'Business Profile & Selling'}
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#635A50] tabular-nums">
                    {userBusinesses.length === 0
                      ? (lang === 'hi' ? 'कोई व्यवसाय नहीं' : 'No business profile yet')
                      : `${userBusinesses.length} ${lang === 'hi' ? 'पंजीकृत' : userBusinesses.length === 1 ? 'profile' : 'profiles'}`}
                  </span>
                </div>

                {activeBusiness ? (
                  <div className="space-y-3">
                    {userBusinesses.length > 1 && (
                      <div>
                        <label htmlFor="profile-business-switcher" className="block text-xs font-medium text-[#635A50] mb-1">
                          {lang === 'hi' ? 'सक्रिय व्यवसाय बदलें' : 'Active business profile'}
                        </label>
                        <select
                          id="profile-business-switcher"
                          value={activeBusinessId ?? activeBusiness.businessId}
                          onChange={(e) => setActiveBusinessId(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-sm text-[#1F1B18]"
                        >
                          {userBusinesses.map((biz) => (
                            <option key={biz.businessId} value={biz.businessId}>
                              {biz.displayName} · {getDistrictLabel(biz.district, lang, DISTRICT_HINDI_MAP)} ({biz.profileStatus.replace(/_/g, ' ')})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#635A50]">
                      <span className="font-semibold text-[#1F1B18]">{activeBusiness.displayName}</span>
                      <span>
                        {lang === 'hi' ? 'स्थिति:' : 'Status:'}{' '}
                        <strong className="text-[#1E2852] uppercase">
                          {activeBusiness.profileStatus.replace(/_/g, ' ')}
                        </strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Link
                        to="/seller/dashboard"
                        className="min-h-[42px] px-3 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold inline-flex items-center justify-center rounded-sm"
                      >
                        {lang === 'hi' ? 'विक्रेता डैशबोर्ड' : 'Seller Dashboard'}
                      </Link>
                      <Link
                        to={`/business/${activeBusiness.businessId}`}
                        className="min-h-[42px] px-3 border border-[#1E2852] text-[#1E2852] text-xs font-semibold inline-flex items-center justify-center rounded-sm"
                      >
                        {lang === 'hi' ? 'स्टोरफ्रंट देखें' : 'View Storefront'}
                      </Link>
                      {hasProducerAccess && (
                        <Link
                          to="/producer"
                          className="min-h-[42px] px-3 border border-[#9A7434] text-[#1F1B18] bg-[#FAF7F1] text-xs font-semibold inline-flex items-center justify-center rounded-sm"
                        >
                          {lang === 'hi' ? 'उत्पाद अपलोड स्टूडियो' : 'Upload Studio'}
                        </Link>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#635A50] leading-relaxed">
                    {lang === 'hi'
                      ? 'उत्पाद जोड़ने, फ़ोटो अपलोड करने और थोक RFQ प्राप्त करने के लिए अपना व्यवसाय प्रोफ़ाइल बनाएँ।'
                      : 'Create a business profile to unlock product uploads, workshop posts, capacity updates, and bulk RFQ quotations.'}
                  </p>
                )}

                <div className="pt-1">
                  <Link
                    to="/business/register"
                    className="min-h-[42px] px-4 border border-[#9E4B32] text-[#9E4B32] hover:bg-[#9E4B32] hover:text-[#FAF7F1] text-xs font-semibold inline-flex items-center justify-center gap-1.5 rounded-sm transition-colors"
                  >
                    <span>
                      {userBusinesses.length > 0
                        ? (lang === 'hi' ? '+ नया व्यवसाय प्रोफ़ाइल बनाएँ' : '+ Create Another Business Profile')
                        : (lang === 'hi' ? 'व्यवसाय प्रोफ़ाइल बनाएँ' : 'Create Business Profile')}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#ECE4D6]">
                <Link
                  to="/buyer/dashboard"
                  className="min-h-[44px] px-4 border border-[#DDD2C0] hover:border-[#1E2852] bg-[#F6F1E7] text-sm font-medium text-[#1F1B18] inline-flex items-center justify-between rounded-sm"
                >
                  <span>{lang === 'hi' ? 'खरीदार / RFQ डैशबोर्ड' : 'Buyer & RFQ Dashboard'}</span>
                  {unreadNotifications > 0 && (
                    <span className="text-xs font-semibold text-[#9E4B32] tabular-nums">({unreadNotifications})</span>
                  )}
                </Link>
                <Link
                  to="/orders"
                  className="min-h-[44px] px-4 border border-[#DDD2C0] hover:border-[#1E2852] bg-[#F6F1E7] text-sm font-medium text-[#1F1B18] inline-flex items-center justify-between rounded-sm"
                >
                  <span>{t.navMyOrders}</span>
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="sm:col-span-2 min-h-[44px] px-4 bg-[#1E2852] text-[#FAF7F1] text-sm font-semibold inline-flex items-center justify-center rounded-sm"
                  >
                    {lang === 'hi' ? 'एडमिन समीक्षा कंसोल (/admin)' : 'Open Admin Review Console (/admin)'}
                  </Link>
                )}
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

  // Signed-out Role Switcher (/login)
  if (modeRoute === 'chooser') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 space-y-6">
        <div className="space-y-2 text-center max-w-2xl mx-auto">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#9E4B32] font-semibold">
            {lang === 'hi' ? 'अपनी भूमिका चुनें' : 'Choose Your Workspace'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18] leading-tight">
            {lang === 'hi' ? 'KalaSanskritiBazar में साइन इन करें' : 'Sign in to KalaSanskritiBazar'}
          </h1>
          <p className="text-sm sm:text-[15px] text-[#635A50]">
            {lang === 'hi'
              ? 'खरीदारों और उत्पादकों/व्यवसायों के लिए अलग-अलग समर्पित कार्यक्षेत्र। एडमिन अधिकार स्वयं नहीं चुने जा सकते।'
              : 'Dedicated experiences for UP craft buyers and verified workshops/businesses. Admin privileges cannot be self-assigned.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Link
            to="/login/buyer"
            className="group bg-[#FAF7F1] border border-[#DDD2C0] hover:border-[#1E2852] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
          >
            <div className="space-y-3">
              <div className="w-12 h-12 bg-[#ECE4D6] flex items-center justify-center">
                <ShoppingBag className="w-6 h-6 text-[#1E2852]" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]">
                {lang === 'hi' ? 'खरीदार लॉगिन' : 'Buyer Sign In'}
              </h2>
              <p className="text-sm text-[#635A50] leading-relaxed">
                {lang === 'hi'
                  ? 'UP के 42 GI जिलों की फ़ीड देखें, उत्पाद सहेजें, तुलना करें, और एक या कई कार्यशालाओं से संयुक्त थोक/फुटकर ऑर्डर (RFQ) बनाएं।'
                  : 'Explore the UP craft feed & workshop updates, save shortlists, compare up to 3 items, and build multi-supplier retail or bulk RFQs.'}
              </p>
            </div>
            <span className="min-h-[48px] px-5 bg-[#1E2852] group-hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-semibold inline-flex items-center justify-between rounded-sm transition-colors">
              <span>{lang === 'hi' ? 'खरीदार पोर्टल खोलें' : 'Continue as Buyer'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </Link>

          <Link
            to="/login/producer"
            className="group bg-[#FAF7F1] border border-[#DDD2C0] hover:border-[#9E4B32] p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors"
          >
            <div className="space-y-3">
              <div className="w-12 h-12 bg-[#ECE4D6] flex items-center justify-center">
                <Building2 className="w-6 h-6 text-[#9E4B32]" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]">
                {lang === 'hi' ? 'उत्पादक / व्यवसाय लॉगिन' : 'Producer & Business Sign In'}
              </h2>
              <p className="text-sm text-[#635A50] leading-relaxed">
                {lang === 'hi'
                  ? 'कारीगर, निर्माता, थोक व्यापारी, वितरक या सहकारी समिति: अपना सार्वजनिक प्रोफ़ाइल, लाइव उत्पाद, ATP क्षमता, कार्यशाला पोस्ट और RFQ कोटेशन प्रबंधित करें।'
                  : 'Artisans, manufacturers, wholesalers, distributors, retailers & cooperatives: manage your storefront, live listings, ATP capacity, workshop posts, and RFQ quotes.'}
              </p>
            </div>
            <span className="min-h-[48px] px-5 bg-[#9E4B32] group-hover:bg-[#823C27] text-[#FAF7F1] text-sm font-semibold inline-flex items-center justify-between rounded-sm transition-colors">
              <span>{lang === 'hi' ? 'व्यवसाय पोर्टल खोलें' : 'Continue as Producer / Business'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </div>
    );
  }

  // Signed-out Role-Specific Login / Create Account View (/login/buyer or /login/producer)
  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-4">
      <div className="flex items-center justify-between text-xs">
        <Link to="/login" className="text-[#635A50] hover:text-[#1E2852] underline">
          ← {lang === 'hi' ? 'भूमिका बदलें' : 'Switch role'}
        </Link>
        <Link
          to={modeRoute === 'buyer' ? '/login/producer' : '/login/buyer'}
          className="text-[#1E2852] font-semibold hover:underline"
        >
          {modeRoute === 'buyer'
            ? (lang === 'hi' ? 'उत्पादक लॉगिन →' : 'Producer login →')
            : (lang === 'hi' ? 'खरीदार लॉगिन →' : 'Buyer login →')}
        </Link>
      </div>
      <div className="bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
            {modeRoute === 'producer'
              ? (lang === 'hi' ? 'उत्पादक एवं व्यवसाय पोर्टल' : 'Producer & Business Portal')
              : (lang === 'hi' ? 'खरीदार पोर्टल' : 'Buyer Portal')}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18] leading-tight [text-wrap:balance]">
            {modeRoute === 'producer'
              ? (lang === 'hi' ? 'अपनी कार्यशाला से जुड़ें' : 'Sign in to Your Workshop')
              : (lang === 'hi' ? 'खरीदार खाते में साइन इन करें' : 'Sign in as a Buyer')}
          </h1>
          <p className="text-sm sm:text-[15px] text-[#635A50] leading-relaxed">
            {modeRoute === 'producer'
              ? (lang === 'hi'
                ? 'साइन इन के बाद आप सीधे /seller/dashboard पर पहुँचेंगे।'
                : 'After sign-in, you will go directly to /seller/dashboard to manage your business profile, listings, and posts.')
              : (lang === 'hi'
                ? 'साइन इन के बाद आप सीधे /buyer/dashboard (फ़ीड और बहु-आपूर्तिकर्ता ड्राफ्ट) पर पहुँचेंगे।'
                : 'After sign-in, you will go directly to /buyer/dashboard to browse the UP craft feed and build multi-supplier orders.')}
          </p>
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

              <div className="space-y-2">
                <span className="block text-sm font-semibold text-[#1F1B18]">
                  {lang === 'hi' ? 'आप किस रूप में जुड़ना चाहते हैं? (एक या अधिक)' : 'How will you use KalaSanskritiBazar? (select one or more)'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CAPABILITY_OPTIONS.map((opt) => {
                    const active = capabilities.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          toggleCapability(opt.id, 'signup');
                          setRole(
                            ['artisan', 'manufacturer', 'wholesaler', 'distributor', 'retailer', 'cooperative', 'exporter'].includes(opt.id)
                              ? 'artisan'
                              : role,
                          );
                        }}
                        className={`min-h-[40px] px-2.5 text-xs font-medium border rounded-sm cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1E2852] text-[#FAF7F1] border-[#1E2852]'
                            : 'bg-[#FAF7F1] text-[#1F1B18] border-[#DDD2C0] hover:border-[#1E2852]'
                        }`}
                      >
                        {lang === 'hi' ? opt.hi : opt.en}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#635A50]">
                  {lang === 'hi'
                    ? 'व्यवसाय प्रोफ़ाइल और सत्यापन साइन-इन के बाद /business/register पर पूरा करें।'
                    : 'Business verification happens after sign-in at /business/register. Admin access cannot be self-selected.'}
                </p>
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
