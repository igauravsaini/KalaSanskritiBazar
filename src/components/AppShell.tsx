import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Camera,
  Grid2x2,
  Hammer,
  Home,
  Languages,
  Layers,
  Menu,
  Mic,
  MicOff,
  Scale,
  Search,
  ShoppingBag,
  TrendingUp,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBuyMode } from '../context/BuyModeContext';
import { useCatalog } from '../context/CatalogContext';
import { useCompare } from '../context/CompareContext';
import { useLanguage } from '../context/LanguageContext';
import { useMultiSupplierCart } from '../context/MultiSupplierCartContext';
import { Link, useRouter } from '../lib/router';
import { BrandLogo, BrandLogoMark } from './BrandLogo';
import { CompareBar } from './CompareBar';
import { ImageSearchModal } from './ImageSearchModal';
import { PWAInstallButton } from './PWAInstallButton';
import { PWAStatusBanner } from './PWAStatusBanner';
import { SahayakChat } from './SahayakChat';

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface AppShellProps {
  children: ReactNode;
  hideBottomBarOnMobile?: boolean;
}

export function AppShell({ children, hideBottomBarOnMobile = false }: AppShellProps) {
  const { lang, t, toggleLang } = useLanguage();
  const {
    firebaseUser,
    profile,
    isAdmin,
    userBusinesses,
    hasProducerAccess,
    unreadNotifications,
  } = useAuth();
  const canUploadListings = hasProducerAccess && userBusinesses.length > 0;
  const { mode, setMode } = useBuyMode();
  const { catalogCounts } = useCatalog();
  const { compareIds, setOpen: setCompareOpen } = useCompare();
  const { summary: draftSummary, setOpen: setDraftOpen } = useMultiSupplierCart();
  const { location, searchParams, navigate } = useRouter();
  const [searchValue, setSearchValue] = useState(searchParams.get('q') ?? '');
  const [listening, setListening] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const recognitionRef = useRef<SpeechRecLike | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    setSearchValue(searchParams.get('q') ?? '');
  }, [searchParams]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  // Debounced live search when already on /products
  useEffect(() => {
    if (!location.pathname.startsWith('/products')) return;
    const currentUrlQ = searchParams.get('q') ?? '';
    const trimmed = searchValue.trim();
    if (trimmed === currentUrlQ) return;
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      if (trimmed) next.set('q', trimmed);
      else next.delete('q');
      const qs = next.toString();
      navigate(qs ? `/products?${qs}` : '/products', { replace: true });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchValue, location.pathname, searchParams, navigate]);

  const handleVoiceSearch = () => {
    const Ctor =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecLike;
          webkitSpeechRecognition?: new () => SpeechRecLike;
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecLike;
        }
      ).webkitSpeechRecognition;

    if (!Ctor) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new Ctor();
    recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setSearchValue(spoken);
        navigate(`/products?q=${encodeURIComponent(spoken)}`);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = searchValue.trim();
    if (trimmed) {
      navigate(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/products');
    }
  };

  const isHome = location.pathname === '/';
  const isProducts = location.pathname.startsWith('/products');
  const isTrending = location.pathname.startsWith('/trending');
  const isOrder = location.pathname === '/order';
  const isOrders = location.pathname.startsWith('/orders') || location.pathname.startsWith('/order/');
  const isProducer = location.pathname.startsWith('/producer');
  const isAccount =
    location.pathname.startsWith('/login') ||
    location.pathname === '/auth' ||
    location.pathname === '/account';

  const accountLabel = firebaseUser
    ? (profile?.displayName || firebaseUser.displayName || t.navAccount).split(' ')[0]
    : t.navSignIn;

  const totalProducts = catalogCounts.totalProducts;
  const totalDistricts = catalogCounts.byDistrict.size;
  const compareCount = compareIds.length;
  const draftCount = draftSummary.lineCount;
  const giLogoActive = searchParams.get('logo') === '1';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F1E7] text-[#1F1B18] overflow-x-clip">
      {/* Desktop High-Utility Sub-Bar: Canonical cluster cue, Retail/Bulk toggle, GI filter, Compare */}
      <div className="hidden md:block bg-[#161E3E] text-[#FAF7F1]/85 border-b border-[#FAF7F1]/10">
        <div className="max-w-7xl mx-auto px-6 h-10 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              to="/products"
              className="whitespace-nowrap hover:text-[#FAF7F1] transition-colors tabular-nums"
            >
              {lang === 'hi'
                ? `${totalDistricts} जिले · ${totalProducts} GI शिल्प सूचीबद्ध`
                : `${totalDistricts} Districts · ${totalProducts} GI Crafts Listed`}
            </Link>
            <span aria-hidden="true" className="text-[#FAF7F1]/25">
              |
            </span>
            <Link
              to="/products?logo=1"
              className={`whitespace-nowrap transition-colors ${
                giLogoActive ? 'text-[#E09F24] font-semibold' : 'hover:text-[#FAF7F1]'
              }`}
            >
              {lang === 'hi' ? 'केवल GI लोगो' : 'GI Logo filter'}
            </Link>
            <span aria-hidden="true" className="text-[#FAF7F1]/25">
              |
            </span>
            <Link
              to="/requirements/new"
              className="whitespace-nowrap hover:text-[#FAF7F1] transition-colors"
            >
              {lang === 'hi' ? 'थोक मांग (RFQ)' : 'Post RFQ'}
            </Link>
            {canUploadListings ? (
              <Link
                to="/seller/dashboard"
                className="whitespace-nowrap hover:text-[#FAF7F1] transition-colors"
              >
                {lang === 'hi' ? 'विक्रेता डैशबोर्ड' : 'Seller Hub'}
              </Link>
            ) : hasProducerAccess ? (
              <Link
                to="/business/register"
                className="whitespace-nowrap hover:text-[#FAF7F1] transition-colors"
              >
                {lang === 'hi' ? 'व्यवसाय जोड़ें' : 'Register Business'}
              </Link>
            ) : null}
            {isAdmin && (
              <Link
                to="/admin"
                className="whitespace-nowrap text-[#E09F24] hover:text-[#FAF7F1] font-semibold transition-colors"
              >
                Admin
              </Link>
            )}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {/* Functional Retail vs Bulk Segmented Toggle */}
            <div
              className="inline-flex items-center bg-[#1E2852] border border-[#FAF7F1]/15 rounded-sm p-0.5"
              role="group"
              aria-label={lang === 'hi' ? 'खरीद मोड' : 'Buying mode'}
            >
              <button
                type="button"
                onClick={() => setMode('retail')}
                aria-pressed={mode === 'retail'}
                className={`px-2.5 py-1 text-[11px] font-medium whitespace-nowrap rounded-xs cursor-pointer transition-colors ${
                  mode === 'retail'
                    ? 'bg-[#FAF7F1] text-[#1E2852]'
                    : 'text-[#FAF7F1]/80 hover:text-[#FAF7F1]'
                }`}
              >
                {lang === 'hi' ? 'फुटकर 1–10' : 'Retail 1–10'}
              </button>
              <button
                type="button"
                onClick={() => setMode('bulk')}
                aria-pressed={mode === 'bulk'}
                className={`px-2.5 py-1 text-[11px] font-medium whitespace-nowrap rounded-xs cursor-pointer transition-colors ${
                  mode === 'bulk'
                    ? 'bg-[#E09F24] text-[#1F1B18]'
                    : 'text-[#FAF7F1]/80 hover:text-[#FAF7F1]'
                }`}
              >
                {lang === 'hi' ? 'थोक 10+' : 'Bulk 10+'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDraftOpen(true)}
              className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                draftCount > 0 ? 'text-[#E09F24] hover:text-[#FAF7F1]' : 'text-[#FAF7F1]/75 hover:text-[#FAF7F1]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'hi' ? `ड्राफ्ट (${draftCount})` : `Draft (${draftCount})`}</span>
            </button>

            {compareCount > 0 ? (
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="inline-flex items-center gap-1.5 text-[#E09F24] hover:text-[#FAF7F1] font-medium whitespace-nowrap cursor-pointer transition-colors tabular-nums"
              >
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {lang === 'hi' ? `तुलना (${compareCount})` : `Compare (${compareCount})`}
                </span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#FAF7F1]/60 whitespace-nowrap tabular-nums">
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'hi' ? 'तुलना (0)' : 'Compare (0)'}</span>
              </span>
            )}
            <PWAInstallButton variant="header" />
          </div>
        </div>
      </div>

      {/* Deep Heritage Indigo Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#1E2852] text-[#FAF7F1] border-b border-[#161E3E]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-5">
          {/* Brand Logo + Wordmark */}
          <Link
            to="/"
            className="min-w-0 flex items-center shrink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F24]"
            aria-label={t.brandName}
          >
            <span className="sm:hidden inline-flex items-center gap-2 min-w-0">
              <BrandLogoMark size={34} theme="dark" />
              <span className="font-display text-[19px] font-bold tracking-[-0.01em] truncate leading-none">
                <span className="text-[#FAF7F1]">KalaSanskriti</span>
                <span className="text-[#E09F24]">Bazar</span>
              </span>
            </span>
            <span className="hidden sm:inline-flex">
              <BrandLogo variant="header" theme="dark" />
            </span>
          </Link>

          {/* Desktop Instant Search with Voice & Visual Search */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex items-center flex-1 max-w-sm lg:max-w-md min-w-[200px]"
            role="search"
          >
            <label htmlFor="desktop-search" className="sr-only">
              {t.searchPlaceholder}
            </label>
            <div className="flex w-full bg-[#FAF7F1] border border-[#DDD2C0]/70 rounded-sm overflow-hidden focus-within:ring-2 focus-within:ring-[#E09F24]">
              <input
                id="desktop-search"
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="flex-1 min-w-0 px-3 py-2 text-[14px] text-[#1F1B18] placeholder:text-[#635A50] bg-[#FAF7F1] focus:outline-none"
              />
              {speechSupported && (
                <button
                  type="button"
                  onClick={handleVoiceSearch}
                  aria-label={
                    listening
                      ? lang === 'hi'
                        ? 'आवाज़ सुनना बंद करें'
                        : 'Stop voice search'
                      : lang === 'hi'
                        ? 'बोलकर खोजें'
                        : 'Voice search'
                  }
                  className={`min-h-[42px] min-w-[38px] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    listening
                      ? 'bg-[#9E2F26] text-white'
                      : 'text-[#1E2852] hover:bg-[#ECE4D6]'
                  }`}
                >
                  {listening ? (
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setImageModalOpen(true)}
                aria-label={lang === 'hi' ? 'फ़ोटो से खोजें' : 'Search by image'}
                className="min-h-[42px] min-w-[38px] inline-flex items-center justify-center text-[#1E2852] hover:bg-[#ECE4D6] shrink-0 cursor-pointer transition-colors"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="submit"
                aria-label={t.searchButton}
                className="min-h-[42px] px-3 inline-flex items-center justify-center bg-[#ECE4D6] hover:bg-[#DDD2C0] text-[#1F1B18] shrink-0 cursor-pointer transition-colors"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* Clean Typography Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-5 text-[13px] tracking-wide font-medium shrink-0"
          >
            {[
              { to: '/products', label: t.navCategories, active: isProducts },
              { to: '/trending', label: t.navTrending, active: isTrending },
              {
                to: mode === 'bulk' ? '/order?mode=bulk' : '/order?mode=retail',
                label: t.navOrder,
                active: isOrder,
              },
              { to: '/orders', label: t.navMyOrders, active: isOrders },
              ...(canUploadListings
                ? [{ to: '/producer', label: t.navProducer, active: isProducer }]
                : []),
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F24] ${
                  item.active
                    ? 'border-[#E09F24] text-[#FAF7F1]'
                    : 'border-transparent text-[#FAF7F1]/80 hover:text-[#FAF7F1] hover:border-[#FAF7F1]/35'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right Controls: Language, Sign In, Mobile Drawer Trigger */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={t.langSwitchAria}
              className="min-h-[44px] sm:min-h-[42px] px-2 sm:px-3 inline-flex items-center justify-center gap-1 rounded-sm border border-[#FAF7F1]/25 hover:border-[#FAF7F1]/60 hover:bg-[#161E3E] text-[#FAF7F1] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Languages className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.langSwitchLabel}</span>
              <span className="sm:hidden">{lang === 'hi' ? 'EN' : 'हिं'}</span>
            </button>

            <Link
              to="/login"
              aria-label={accountLabel}
              className={`min-h-[44px] min-w-[44px] sm:min-w-0 sm:min-h-[42px] sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-sm text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
                isAccount
                  ? 'bg-[#FAF7F1] text-[#1E2852] border-[#FAF7F1]'
                  : 'text-[#FAF7F1] border-[#FAF7F1]/25 hover:border-[#FAF7F1]/60 hover:bg-[#161E3E]'
              }`}
            >
              <UserCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline max-w-[80px] truncate">{accountLabel}</span>
              {unreadNotifications > 0 && (
                <span
                  aria-label={`${unreadNotifications} unread notifications`}
                  className="text-[10px] font-bold px-1 rounded-xs bg-[#E09F24] text-[#1F1B18] tabular-nums"
                >
                  {unreadNotifications}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={lang === 'hi' ? 'मेनू खोलें' : 'Open menu'}
              aria-expanded={drawerOpen}
              className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-sm border border-[#FAF7F1]/25 hover:bg-[#161E3E] text-[#FAF7F1] shrink-0 cursor-pointer transition-colors"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Responsive Slide-Over Menu Drawer (360px mobile & tablet) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end" role="dialog" aria-modal="true" aria-label={lang === 'hi' ? 'नेविगेशन मेनू' : 'Navigation menu'}>
          <div
            className="fixed inset-0 bg-[#1F1B18]/45"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[min(320px,88vw)] h-full bg-[#FAF7F1] text-[#1F1B18] border-l border-[#DDD2C0] flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#DDD2C0] bg-[#1E2852] text-[#FAF7F1]">
              <div className="inline-flex items-center gap-2 min-w-0">
                <BrandLogoMark size={30} theme="dark" />
                <span className="font-display text-lg font-bold truncate">KalaSanskritiBazar</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={lang === 'hi' ? 'मेनू बंद करें' : 'Close menu'}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#FAF7F1] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
              {/* Retail / Bulk Mode Toggle */}
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
                  {lang === 'hi' ? 'खरीद मोड' : 'Buying Mode'}
                </p>
                <div className="grid grid-cols-2 border border-[#DDD2C0] bg-[#ECE4D6] p-1 rounded-sm gap-1">
                  <button
                    type="button"
                    onClick={() => setMode('retail')}
                    aria-pressed={mode === 'retail'}
                    className={`min-h-[44px] px-2 text-xs font-medium rounded-xs cursor-pointer transition-colors ${
                      mode === 'retail'
                        ? 'bg-[#1E2852] text-[#FAF7F1]'
                        : 'text-[#1F1B18]'
                    }`}
                  >
                    {lang === 'hi' ? 'फुटकर (1–10)' : 'Retail (1–10)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('bulk')}
                    aria-pressed={mode === 'bulk'}
                    className={`min-h-[44px] px-2 text-xs font-medium rounded-xs cursor-pointer transition-colors ${
                      mode === 'bulk'
                        ? 'bg-[#1E2852] text-[#FAF7F1]'
                        : 'text-[#1F1B18]'
                    }`}
                  >
                    {lang === 'hi' ? 'थोक (10+)' : 'Bulk (10+)'}
                  </button>
                </div>
              </div>

              {/* Navigation Links */}
              <nav className="divide-y divide-[#DDD2C0] border-y border-[#DDD2C0]">
                {[
                  { to: '/', label: t.navHome },
                  { to: '/products', label: t.navCategories },
                  { to: '/products?logo=1', label: lang === 'hi' ? 'केवल GI लोगो' : 'GI Logo filter' },
                  { to: '/trending', label: t.navTrending },
                  {
                    to: mode === 'bulk' ? '/order?mode=bulk' : '/order?mode=retail',
                    label: t.navOrder,
                  },
                  { to: '/orders', label: t.navMyOrders },
                  { to: '/requirements/new', label: lang === 'hi' ? 'थोक मांग (RFQ)' : 'Post Bulk Requirement' },
                  { to: '/buyer/dashboard', label: lang === 'hi' ? 'खरीदार डैशबोर्ड' : 'Buyer Dashboard' },
                  ...(canUploadListings
                    ? [
                        { to: '/seller/dashboard', label: lang === 'hi' ? 'विक्रेता डैशबोर्ड' : 'Seller Dashboard' },
                        { to: '/producer', label: t.navProducer },
                      ]
                    : hasProducerAccess
                      ? [{ to: '/business/register', label: lang === 'hi' ? 'व्यवसाय पंजीकरण' : 'Register Business' }]
                      : []),
                  ...(isAdmin ? [{ to: '/admin', label: 'Admin Console' }] : []),
                  ...(firebaseUser
                    ? [{ to: '/login', label: accountLabel }]
                    : [
                        { to: '/login/buyer', label: lang === 'hi' ? 'खरीदार लॉगिन' : 'Buyer Sign In' },
                        { to: '/login/producer', label: lang === 'hi' ? 'निर्माता / विक्रेता लॉगिन' : 'Producer Sign In' },
                      ]),
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="min-h-[48px] px-1 flex items-center justify-between text-[15px] font-medium text-[#1F1B18] hover:text-[#1E2852]"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
                  </Link>
                ))}
              </nav>

              {/* Multi-Supplier Draft Shortcut */}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setDraftOpen(true);
                }}
                className="w-full min-h-[48px] px-4 bg-[#1E2852] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 rounded-sm cursor-pointer tabular-nums"
              >
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>
                  {lang === 'hi'
                    ? `बहु-आपूर्तिकर्ता ड्राफ्ट (${draftCount})`
                    : `Multi-Supplier Draft (${draftCount})`}
                </span>
              </button>

              {/* Live Compare Shortcut */}
              <button
                type="button"
                disabled={compareCount === 0}
                onClick={() => {
                  setDrawerOpen(false);
                  if (compareCount > 0) setCompareOpen(true);
                }}
                className="w-full min-h-[48px] px-4 border border-[#1E2852] text-[#1E2852] disabled:opacity-50 text-sm font-medium inline-flex items-center justify-center gap-2 rounded-sm cursor-pointer tabular-nums"
              >
                <Scale className="w-4 h-4" aria-hidden="true" />
                <span>
                  {lang === 'hi'
                    ? `चयनित तुलना (${compareCount}/3)`
                    : `Compare selected (${compareCount}/3)`}
                </span>
              </button>

              <PWAInstallButton variant="drawer" />

              <p className="text-xs text-[#635A50] leading-relaxed">
                {t.footerDisclaimer}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Non-sticky mobile search bar directly below top header */}
      <div className="md:hidden bg-[#1E2852] px-3 pb-3 pt-1">
        <form onSubmit={handleSearchSubmit} className="flex w-full" role="search">
          <label htmlFor="mobile-search" className="sr-only">
            {t.searchPlaceholder}
          </label>
          <div className="flex w-full bg-[#FAF7F1] rounded-sm overflow-hidden border border-[#161E3E] focus-within:ring-2 focus-within:ring-[#E09F24]">
            <input
              id="mobile-search"
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="flex-1 min-w-0 min-h-[48px] px-3 text-[16px] text-[#1F1B18] placeholder:text-[#635A50] bg-[#FAF7F1] focus:outline-none"
            />
            {speechSupported && (
              <button
                type="button"
                onClick={handleVoiceSearch}
                aria-label={
                  listening
                    ? lang === 'hi'
                      ? 'आवाज़ सुनना बंद करें'
                      : 'Stop voice search'
                    : lang === 'hi'
                      ? 'बोलकर खोजें'
                      : 'Voice search'
                }
                className={`min-h-[48px] min-w-[44px] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  listening ? 'bg-[#9E2F26] text-white' : 'text-[#1E2852]'
                }`}
              >
                {listening ? (
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setImageModalOpen(true)}
              aria-label={lang === 'hi' ? 'फ़ोटो से खोजें' : 'Search by image'}
              className="min-h-[48px] min-w-[44px] inline-flex items-center justify-center text-[#1E2852] shrink-0 cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="submit"
              aria-label={t.searchButton}
              className="min-h-[48px] min-w-[46px] px-3 inline-flex items-center justify-center bg-[#ECE4D6] text-[#1F1B18] shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>

      {/* Main Content */}
      <main className={`flex-1 ${hideBottomBarOnMobile ? 'pb-24 md:pb-20' : 'pb-28 md:pb-20'}`}>
        {children}
      </main>

      {/* Quiet Museum-Grade Footer with Brand Logo & Honest Disclosure */}
      <footer
        className={`bg-[#ECE4D6]/65 border-t border-[#DDD2C0] ${
          hideBottomBarOnMobile ? 'pb-24 md:pb-12' : 'pb-28 md:pb-12'
        } pt-12`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
            <div className="space-y-3">
              <BrandLogo variant="footer" theme="light" />
              <p className="text-sm text-[#635A50] max-w-md leading-relaxed">{t.tagline}</p>
            </div>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium"
            >
              <Link to="/products" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {t.navCategories}
              </Link>
              <Link to="/trending" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {t.navTrending}
              </Link>
              <Link to="/order" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {t.navOrder}
              </Link>
              <Link to="/orders" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {t.navMyOrders}
              </Link>
              {canUploadListings ? (
                <Link to="/producer" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                  {t.navProducer}
                </Link>
              ) : (
                <Link to="/business/register" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                  {lang === 'hi' ? 'व्यवसाय जोड़ें' : 'Register Business'}
                </Link>
              )}
              <Link to="/buyer/dashboard" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {lang === 'hi' ? 'खरीदार फ़ीड' : 'Buyer Feed'}
              </Link>
              <Link to="/login/buyer" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {lang === 'hi' ? 'खरीदार लॉगिन' : 'Buyer Login'}
              </Link>
              <Link to="/login/producer" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {lang === 'hi' ? 'निर्माता लॉगिन' : 'Producer Login'}
              </Link>
              <PWAInstallButton variant="footer" />
            </nav>
          </div>
          <div className="pt-5 border-t border-[#DDD2C0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#635A50] leading-relaxed">
            <span>
              {t.footerDisclaimer} · {t.qrNote}
            </span>
            <span className="tabular-nums whitespace-nowrap">
              {lang === 'hi'
                ? `${totalDistricts} जिले · ${totalProducts} GI/ODOP शिल्प`
                : `${totalDistricts} Districts · ${totalProducts} GI/ODOP Crafts`}
            </span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (5 core destinations, >=48px targets) */}
      {!hideBottomBarOnMobile && (
        <nav
          aria-label="Primary mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#FAF7F1] border-t border-[#DDD2C0] grid grid-cols-5"
        >
          {[
            { to: '/', label: t.navHome, icon: Home, active: isHome },
            { to: '/products', label: t.navCategories, icon: Grid2x2, active: isProducts },
            { to: '/trending', label: t.navTrending, icon: TrendingUp, active: isTrending },
            {
              to: mode === 'bulk' ? '/order?mode=bulk' : '/order?mode=retail',
              label: lang === 'hi' ? 'ऑर्डर' : 'Order',
              icon: ShoppingBag,
              active: isOrder,
            },
            canUploadListings
              ? { to: '/producer', label: t.navProducer, icon: Hammer, active: isProducer }
              : {
                  to: firebaseUser ? '/buyer/dashboard' : '/login',
                  label: firebaseUser ? (lang === 'hi' ? 'फ़ीड' : 'Feed') : accountLabel,
                  icon: UserCircle2,
                  active: isAccount || location.pathname.startsWith('/buyer'),
                },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`flex flex-col items-center justify-center min-h-[48px] text-[10px] font-medium tracking-wide transition-colors ${
                  tab.active ? 'text-[#1E2852] border-t-2 border-[#9E4B32]' : 'text-[#635A50]'
                }`}
              >
                <Icon
                  className="w-5 h-5 mb-0.5 shrink-0"
                  strokeWidth={tab.active ? 2.1 : 1.6}
                  aria-hidden="true"
                />
                <span className="truncate max-w-full px-0.5">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {/* Sticky Compare Bar & Slide-up Comparison Modal */}
      <CompareBar />

      {/* Global Search with Image Modal */}
      <ImageSearchModal open={imageModalOpen} onClose={() => setImageModalOpen(false)} />

      {/* Global Bilingual Sahayak Assistant */}
      <SahayakChat />

      {/* PWA Update Prompt & Offline Connectivity Indicator */}
      <PWAStatusBanner />
    </div>
  );
}
