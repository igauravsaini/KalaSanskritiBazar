import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  Camera,
  Grid2x2,
  Home,
  Languages,
  Mic,
  MicOff,
  Search,
  ShoppingBag,
  TrendingUp,
  UserCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Link, useRouter } from '../lib/router';
import { CompareBar } from './CompareBar';
import { ImageSearchModal } from './ImageSearchModal';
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
  const { firebaseUser, profile } = useAuth();
  const { location, searchParams, navigate } = useRouter();
  const [searchValue, setSearchValue] = useState(searchParams.get('q') ?? '');
  const [listening, setListening] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const recognitionRef = useRef<SpeechRecLike | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    setSearchValue(searchParams.get('q') ?? '');
  }, [searchParams]);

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
  const isAccount =
    location.pathname === '/login' ||
    location.pathname === '/auth' ||
    location.pathname === '/account';

  const accountLabel = firebaseUser
    ? (profile?.displayName || firebaseUser.displayName || t.navAccount).split(' ')[0]
    : t.navSignIn;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F1E7] text-[#1F1B18] overflow-x-clip">
      {/* Refined Deep Indigo Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#1E2852] text-[#FAF7F1] border-b border-[#161E3E]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 sm:h-[70px] flex items-center justify-between gap-2 sm:gap-6">
          <Link
            to="/"
            className="font-display text-[17px] sm:text-[26px] font-semibold tracking-wide min-w-0 truncate text-[#FAF7F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F24]"
          >
            {t.brandName}
          </Link>

          {/* Desktop Search inside header */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex items-center flex-1 max-w-md"
            role="search"
          >
            <label htmlFor="desktop-search" className="sr-only">
              {t.searchPlaceholder}
            </label>
            <div className="flex w-full bg-[#FAF7F1] border border-[#DDD2C0]/60 rounded-sm overflow-hidden focus-within:ring-1 focus-within:ring-[#E09F24]">
              <input
                id="desktop-search"
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="flex-1 min-w-0 px-3.5 py-2 text-[15px] text-[#1F1B18] placeholder:text-[#635A50] bg-[#FAF7F1] focus:outline-none"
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
                className="min-h-[42px] px-3.5 inline-flex items-center justify-center bg-[#ECE4D6] hover:bg-[#DDD2C0] text-[#1F1B18] text-xs tracking-wide uppercase font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-[13px] tracking-wide uppercase font-medium shrink-0">
            <Link
              to="/products"
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                isProducts
                  ? 'border-[#E09F24] text-[#FAF7F1]'
                  : 'border-transparent text-[#FAF7F1]/80 hover:text-[#FAF7F1]'
              }`}
            >
              {t.navCategories}
            </Link>
            <Link
              to="/trending"
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                isTrending
                  ? 'border-[#E09F24] text-[#FAF7F1]'
                  : 'border-transparent text-[#FAF7F1]/80 hover:text-[#FAF7F1]'
              }`}
            >
              {t.navTrending}
            </Link>
            <Link
              to="/order"
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                isOrder
                  ? 'border-[#E09F24] text-[#FAF7F1]'
                  : 'border-transparent text-[#FAF7F1]/80 hover:text-[#FAF7F1]'
              }`}
            >
              {t.navOrder}
            </Link>
            <Link
              to="/orders"
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                location.pathname === '/orders'
                  ? 'border-[#E09F24] text-[#FAF7F1]'
                  : 'border-transparent text-[#FAF7F1]/80 hover:text-[#FAF7F1]'
              }`}
            >
              {lang === 'hi' ? 'मेरे ऑर्डर' : 'Orders'}
            </Link>
          </nav>

          {/* Right controls: Account + Language */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/login"
              className={`min-h-[44px] sm:min-h-[42px] px-2 sm:px-3 inline-flex items-center justify-center gap-1 rounded-sm text-xs tracking-wide font-medium whitespace-nowrap shrink-0 transition-colors border ${
                isAccount
                  ? 'bg-[#FAF7F1] text-[#1E2852] border-[#FAF7F1]'
                  : 'text-[#FAF7F1] border-[#FAF7F1]/25 hover:border-[#FAF7F1]/60 hover:bg-[#161E3E]'
              }`}
            >
              <UserCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[68px] sm:max-w-[84px] truncate">{accountLabel}</span>
            </Link>

            <button
              type="button"
              onClick={toggleLang}
              aria-label={t.langSwitchAria}
              className="min-h-[44px] sm:min-h-[42px] px-2 sm:px-3 inline-flex items-center justify-center gap-1 rounded-sm border border-[#FAF7F1]/25 hover:border-[#FAF7F1]/60 hover:bg-[#161E3E] text-[#FAF7F1] text-xs tracking-wide font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Languages className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.langSwitchLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Non-sticky mobile search bar directly below top header */}
      <div className="md:hidden bg-[#1E2852] px-4 pb-3.5 pt-1">
        <form onSubmit={handleSearchSubmit} className="flex w-full" role="search">
          <label htmlFor="mobile-search" className="sr-only">
            {t.searchPlaceholder}
          </label>
          <div className="flex w-full bg-[#FAF7F1] rounded-sm overflow-hidden border border-[#161E3E]">
            <input
              id="mobile-search"
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="flex-1 min-w-0 min-h-[46px] px-3 text-[16px] text-[#1F1B18] placeholder:text-[#635A50] bg-[#FAF7F1] focus:outline-none"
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
                className={`min-h-[46px] min-w-[42px] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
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
              className="min-h-[46px] min-w-[42px] inline-flex items-center justify-center text-[#1E2852] shrink-0 cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="submit"
              aria-label={t.searchButton}
              className="min-h-[46px] min-w-[44px] px-3 inline-flex items-center justify-center bg-[#ECE4D6] text-[#1F1B18] shrink-0 cursor-pointer"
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

      {/* Quiet Editorial Footer with Honest Disclosure tucked neatly */}
      <footer
        className={`bg-[#ECE4D6]/60 border-t border-[#DDD2C0] ${
          hideBottomBarOnMobile ? 'pb-24 md:pb-12' : 'pb-24 md:pb-12'
        } pt-10`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
            <div>
              <p className="font-display text-2xl font-semibold text-[#1E2852] tracking-wide">
                {t.brandName}
              </p>
              <p className="mt-1 text-sm text-[#635A50] max-w-md">{t.tagline}</p>
            </div>
            <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <Link to="/products" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {t.navCategories}
              </Link>
              <Link to="/trending" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {t.navTrending}
              </Link>
              <Link to="/order" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {t.navOrder}
              </Link>
              <Link to="/producer" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {t.navProducer}
              </Link>
              <Link to="/login" className="text-[#1F1B18] hover:text-[#9E4B32] transition-colors">
                {t.navAccount}
              </Link>
            </nav>
          </div>
          <div className="pt-4 border-t border-[#DDD2C0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#635A50]">
            <span>
              {t.footerDisclaimer} · {t.qrNote}
            </span>
            <span>
              {lang === 'hi'
                ? '42 उत्तर प्रदेश GI जिले एवं जयपुर स्टूडियो संग्रह'
                : '42 Uttar Pradesh GI districts & Jaipur studio cluster'}
            </span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      {!hideBottomBarOnMobile && (
        <nav
          aria-label="Primary mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#FAF7F1] border-t border-[#DDD2C0] grid grid-cols-4"
        >
          <Link
            to="/"
            className={`flex flex-col items-center justify-center min-h-[48px] text-[11px] font-medium tracking-wide transition-colors ${
              isHome ? 'text-[#1E2852] border-t-2 border-[#9E4B32]' : 'text-[#635A50]'
            }`}
          >
            <Home className="w-5 h-5 mb-0.5" strokeWidth={isHome ? 2.1 : 1.6} aria-hidden="true" />
            <span className="truncate max-w-full px-1">{t.navHome}</span>
          </Link>
          <Link
            to="/products"
            className={`flex flex-col items-center justify-center min-h-[48px] text-[11px] font-medium tracking-wide transition-colors ${
              isProducts ? 'text-[#1E2852] border-t-2 border-[#9E4B32]' : 'text-[#635A50]'
            }`}
          >
            <Grid2x2
              className="w-5 h-5 mb-0.5"
              strokeWidth={isProducts ? 2.1 : 1.6}
              aria-hidden="true"
            />
            <span className="truncate max-w-full px-1">{t.navCategories}</span>
          </Link>
          <Link
            to="/trending"
            className={`flex flex-col items-center justify-center min-h-[48px] text-[11px] font-medium tracking-wide transition-colors ${
              isTrending ? 'text-[#1E2852] border-t-2 border-[#9E4B32]' : 'text-[#635A50]'
            }`}
          >
            <TrendingUp
              className="w-5 h-5 mb-0.5"
              strokeWidth={isTrending ? 2.1 : 1.6}
              aria-hidden="true"
            />
            <span className="truncate max-w-full px-1">{t.navTrending}</span>
          </Link>
          <Link
            to="/order"
            className={`flex flex-col items-center justify-center min-h-[48px] text-[11px] font-medium tracking-wide transition-colors ${
              isOrder ? 'text-[#1E2852] border-t-2 border-[#9E4B32]' : 'text-[#635A50]'
            }`}
          >
            <ShoppingBag
              className="w-5 h-5 mb-0.5"
              strokeWidth={isOrder ? 2.1 : 1.6}
              aria-hidden="true"
            />
            <span className="truncate max-w-full px-1">{t.navOrder}</span>
          </Link>
        </nav>
      )}

      {/* Sticky Compare Bar & Slide-up Comparison Modal */}
      <CompareBar />

      {/* Global Search with Image Modal */}
      <ImageSearchModal open={imageModalOpen} onClose={() => setImageModalOpen(false)} />

      {/* Global Bilingual AI Assistant */}
      <SahayakChat />
    </div>
  );
}
