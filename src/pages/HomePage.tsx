import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Hammer,
  MessageCircleQuestion,
  Mic,
  Search,
} from 'lucide-react';
import { CatalogStatusBanner } from '../components/CatalogStatusBanner';
import { CategoryIconGlyph } from '../components/CraftMedia';
import { HeroCarousel } from '../components/HeroCarousel';
import { ProductCard } from '../components/ProductCard';
import { openSahayakWithQuestion } from '../components/SahayakChat';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { STUDIO_IMAGES } from '../data/seedData';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatNumber } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { Link } from '../lib/router';
import type { CraftCategory } from '../types/catalog';

const CATEGORY_STRIP: Array<{ key: CraftCategory; labelEn: string; labelHi: string }> = [
  { key: 'brass', labelEn: 'Brass & Metal', labelHi: 'पीतल एवं धातु' },
  { key: 'textile', labelEn: 'Textiles & Loom', labelHi: 'वस्त्र एवं हथकरघा' },
  { key: 'wood', labelEn: 'Wood & Bamboo', labelHi: 'काष्ठ एवं खिलौने' },
  { key: 'glass', labelEn: 'Glass & Beads', labelHi: 'कांच एवं मोती' },
  { key: 'perfume', labelEn: 'Attar & Perfume', labelHi: 'इत्र एवं सुगंध' },
  { key: 'pottery', labelEn: 'Pottery & Clay', labelHi: 'पॉटरी एवं मिट्टी' },
  { key: 'stone', labelEn: 'Stone Inlay', labelHi: 'पत्थर पच्चीकारी' },
  { key: 'food', labelEn: 'Regional Foods', labelHi: 'क्षेत्रीय खाद्य' },
  { key: 'music', labelEn: 'Instruments', labelHi: 'वाद्य यंत्र' },
  { key: 'leather', labelEn: 'Leatherwork', labelHi: 'चमड़ा शिल्प' },
  { key: 'craft', labelEn: 'Paper & Art', labelHi: 'कागज़ एवं कला' },
  { key: 'metal', labelEn: 'Locks & Hardware', labelHi: 'ताले एवं हार्डवेयर' },
];

const SECONDARY_CLUSTERS = [
  { district: 'Moradabad', image: STUDIO_IMAGES.artisanHands, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Azamgarh', image: STUDIO_IMAGES.nizamabadClay, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Lucknow', image: STUDIO_IMAGES.lucknowChikankari, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Kannauj', image: STUDIO_IMAGES.attarFlacon, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Saharanpur', image: STUDIO_IMAGES.woodBox, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Bulandshahr', image: STUDIO_IMAGES.khurjaCeramic, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
] as const;

export function HomePage() {
  const { lang, t } = useLanguage();
  const { hasProducerAccess, userBusinesses } = useAuth();
  const canUploadListings = hasProducerAccess && userBusinesses.length > 0;
  const { products, producers, catalogCounts, loading, error, refresh } = useCatalog();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [districtQuery, setDistrictQuery] = useState('');

  const giCountMap = catalogCounts.byDistrict;
  const totalProducts = catalogCounts.totalProducts;
  const totalDistricts = giCountMap.size;
  const giLogoCount = useMemo(
    () => products.filter((item) => item.isGiLogo).length,
    [products],
  );
  const varanasiCount = giCountMap.get('Varanasi') ?? 23;

  // Seasonal & Trending Crafts (4 picks)
  const trendingPicks = useMemo(() => {
    return products.filter((item) => item.isTrending).slice(0, 4);
  }, [products]);

  // Brass from Moradabad curated shelf (4 picks)
  const moradabadBrass = useMemo(() => {
    return products
      .filter((item) => item.district === 'Moradabad' && item.category === 'brass')
      .slice(0, 4);
  }, [products]);

  // Searchable All 42 UP Craft Districts
  const filteredDistricts = useMemo(() => {
    const q = districtQuery.trim().toLowerCase();
    if (!q) return ALL_DISTRICTS;
    return ALL_DISTRICTS.filter((district) => {
      const hi = DISTRICT_HINDI_MAP[district] ?? '';
      return district.toLowerCase().includes(q) || hi.includes(districtQuery.trim());
    });
  }, [districtQuery]);

  return (
    <div className="space-y-12 sm:space-y-16">
      <CatalogStatusBanner />

      {/* 1. Full-Bleed Editorial Hero Carousel */}
      <div>
        <HeroCarousel />

        {/* 2. Horizontal Scrollable Category Strip */}
        <section
          aria-label={t.sectionCategories}
          className="bg-[#FAF7F1] border-b border-[#DDD2C0]"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6">
            <div className="flex items-stretch overflow-x-auto gap-1 sm:gap-2 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {CATEGORY_STRIP.map((cat) => (
                <Link
                  key={cat.key}
                  to={`/products?category=${cat.key}`}
                  className="group shrink-0 min-h-[48px] px-3.5 py-2 flex items-center gap-2 border-b-2 border-transparent hover:border-[#9E4B32] text-sm text-[#1F1B18] hover:text-[#1E2852] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#1E2852]"
                >
                  <CategoryIconGlyph
                    category={cat.key}
                    className="w-4 h-4 text-[#9A7434] group-hover:text-[#1E2852] shrink-0 transition-colors"
                  />
                  <span className="font-medium">
                    {lang === 'hi' ? cat.labelHi : cat.labelEn}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Canonical 4-Stat Trust Bar (single source of truth from catalogCounts) */}
        <section
          aria-label={lang === 'hi' ? 'संग्रह के आंकड़े' : 'Catalog highlights'}
          className="bg-[#F6F1E7] border-b border-[#DDD2C0]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
            <div className="space-y-0.5">
              <p className="font-display text-3xl sm:text-4xl font-semibold text-[#1E2852] tabular-nums leading-none">
                {formatNumber(totalProducts)}
              </p>
              <p className="text-xs sm:text-sm text-[#635A50]">
                {lang === 'hi' ? 'कुल सूचीबद्ध GI/ODOP शिल्प' : 'Listed GI & ODOP crafts'}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="font-display text-3xl sm:text-4xl font-semibold text-[#1E2852] tabular-nums leading-none">
                {formatNumber(totalDistricts)}
              </p>
              <p className="text-xs sm:text-sm text-[#635A50]">
                {lang === 'hi' ? 'यूपी GI शिल्प जिले' : 'UP GI craft districts'}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="font-display text-3xl sm:text-4xl font-semibold text-[#1E2852] tabular-nums leading-none">
                {formatNumber(producers.length)}
              </p>
              <p className="text-xs sm:text-sm text-[#635A50]">
                {lang === 'hi' ? 'नमूना कार्यशालाएँ व गिल्ड' : 'Sample workshops & guilds'}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="font-display text-3xl sm:text-4xl font-semibold text-[#1E2852] tabular-nums leading-none">
                {formatNumber(giLogoCount)}
              </p>
              <p className="text-xs sm:text-sm text-[#635A50]">
                {lang === 'hi' ? 'GI लोगो चिह्नित प्रविष्टियाँ' : 'GI Logo tagged entries'}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* 4. Seasonal & Trending Crafts */}
      <section aria-labelledby="seasonal-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-baseline justify-between gap-4 pb-4 mb-6 border-b border-[#DDD2C0]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
              {lang === 'hi' ? 'लोकप्रिय चयन' : 'Curated Highlights'}
            </p>
            <h2
              id="seasonal-heading"
              className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
            >
              {lang === 'hi' ? 'मौसमी और ट्रेंडिंग शिल्प' : 'Seasonal & Trending Crafts'}
            </h2>
          </div>
          <Link
            to="/trending"
            className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434] hover:text-[#9E4B32] hover:border-[#9E4B32] whitespace-nowrap shrink-0 transition-colors"
          >
            {t.sectionViewTrending}
          </Link>
        </div>

        {loading && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-7" aria-busy="true">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="pb-4 border-b border-[#DDD2C0] animate-pulse">
                <div className="aspect-[4/3] bg-[#ECE4D6]" />
                <div className="mt-3.5 h-3 w-1/3 bg-[#ECE4D6]" />
                <div className="mt-2 h-5 w-4/5 bg-[#ECE4D6]" />
                <div className="mt-3 h-4 w-1/2 bg-[#ECE4D6]" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 text-center space-y-3">
            <StatusText tone="error" label={t.errorTitle} className="justify-center" />
            <p className="text-sm text-[#635A50] break-words">{error}</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="min-h-[44px] px-5 border border-[#1E2852] text-[#1E2852] text-sm font-medium cursor-pointer"
            >
              {t.errorRetry}
            </button>
          </div>
        )}

        {!loading && !error && trendingPicks.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-7">
            {trendingPicks.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* 5. Brass from Moradabad — Workshop Story & Split-Ready Shelf */}
      {!loading && !error && moradabadBrass.length > 0 && (
        <section aria-labelledby="moradabad-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 pb-6 mb-6 border-b border-[#DDD2C0] items-end">
            <div className="lg:col-span-7 space-y-2">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
                {lang === 'hi' ? 'पीतल नगरी · उत्तर प्रदेश' : 'Metal Craft Cluster · Uttar Pradesh'}
              </p>
              <h2
                id="moradabad-heading"
                className="font-display text-2xl sm:text-4xl font-semibold text-[#1F1B18] leading-tight"
              >
                {lang === 'hi' ? 'मुरादाबाद का पीतल शिल्प' : 'Brass from Moradabad'}
              </h2>
              <p className="text-sm sm:text-[15px] text-[#635A50] max-w-2xl leading-relaxed">
                {lang === 'hi'
                  ? 'दीयों, उरली और आरती पात्रों की बड़ी ज़रूरत? समय-सीमा और मूल्य के हिसाब से कई कार्यशालाओं में ऑर्डर अपने आप बाँटा जाता है।'
                  : 'Planning festive diyas, urlis, or ceremonial pieces? Orders of 10+ pcs split fairly across eligible Moradabad workshops by price and lead time.'}
              </p>
            </div>
            <div className="lg:col-span-5 flex lg:justify-end">
              <Link
                to="/products?district=Moradabad&category=brass"
                className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434] hover:text-[#9E4B32] hover:border-[#9E4B32] whitespace-nowrap transition-colors"
              >
                {lang === 'hi' ? 'मुरादाबाद के सभी पीतल शिल्प' : 'View all Moradabad brass'}
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-7">
            {moradabadBrass.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 6. Heritage Crafts Across Uttar Pradesh (Asymmetric Cluster Mosaic) */}
      <section aria-labelledby="districts-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-baseline justify-between gap-4 pb-4 mb-6 border-b border-[#DDD2C0]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
              {lang === 'hi' ? 'कार्यशाला से सीधे' : 'From the Workshops'}
            </p>
            <h2
              id="districts-heading"
              className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
            >
              {lang === 'hi'
                ? 'उत्तर प्रदेश के विरासत शिल्प'
                : 'Heritage crafts across Uttar Pradesh'}
            </h2>
          </div>
          <Link
            to="/products"
            className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434] hover:text-[#9E4B32] hover:border-[#9E4B32] whitespace-nowrap shrink-0 transition-colors"
          >
            {t.sectionViewAll}
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* Dominant Lead Feature: Varanasi */}
          <Link
            to="/products?district=Varanasi"
            className="group lg:col-span-6 flex flex-col border-b border-[#DDD2C0] hover:border-[#9E4B32] pb-5 transition-colors"
          >
            <div className="overflow-hidden border border-[#DDD2C0]/80 bg-[#ECE4D6]">
              <img
                src={STUDIO_IMAGES.varanasiLoom}
                alt={getDistrictLabel('Varanasi', lang, DISTRICT_HINDI_MAP)}
                width={900}
                height={675}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="w-full aspect-[4/3] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            </div>
            <div className="pt-4 flex flex-col gap-1.5">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
                {lang === 'hi' ? 'उत्तर प्रदेश · प्रमुख क्लस्टर' : 'Uttar Pradesh · Lead Cluster'}
              </p>
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18] group-hover:text-[#1E2852] transition-colors">
                  {getDistrictLabel('Varanasi', lang, DISTRICT_HINDI_MAP)}
                </h3>
                <span className="text-sm text-[#635A50] tabular-nums whitespace-nowrap">
                  {varanasiCount} {t.districtCountSuffix}
                </span>
              </div>
              <p className="text-sm sm:text-[15px] text-[#635A50] leading-relaxed max-w-lg">
                {lang === 'hi'
                  ? 'बनारस ब्रोकेड व साड़ियाँ, गुलाबी मीनाकारी, तबला, शहनाई, कांच मोती और पारंपरिक भोजन — भारत की सबसे समृद्ध GI विरासत।'
                  : 'Banaras Brocades & Sarees, Gulabi Meenakari, Tabla, Shehnai, Glass Beads, and heritage culinary traditions woven across one historic city.'}
              </p>
            </div>
          </Link>

          {/* Right 6-col Editorial 2×3 Mosaic */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-6">
            {SECONDARY_CLUSTERS.map((cluster) => {
              const label = getDistrictLabel(cluster.district, lang, DISTRICT_HINDI_MAP);
              const count = giCountMap.get(cluster.district) ?? 0;
              return (
                <Link
                  key={cluster.district}
                  to={`/products?district=${encodeURIComponent(cluster.district)}`}
                  className="group flex flex-col border-b border-[#DDD2C0] hover:border-[#9E4B32] pb-3.5 transition-colors"
                >
                  <div className="overflow-hidden border border-[#DDD2C0]/70 bg-[#ECE4D6]">
                    <img
                      src={cluster.image}
                      alt={label}
                      width={600}
                      height={450}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-full aspect-[4/3] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="pt-2.5 flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[#1F1B18] group-hover:text-[#1E2852] truncate transition-colors">
                      {label}
                    </h3>
                    {count > 0 && (
                      <span className="text-xs text-[#635A50] tabular-nums shrink-0">{count}</span>
                    )}
                  </div>
                  <p className="text-[11px] uppercase tracking-[0.08em] text-[#635A50]">
                    {lang === 'hi' ? cluster.stateHi : cluster.stateEn}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Searchable "Browse All 42 UP Craft Districts" */}
      <section aria-labelledby="all-districts-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#FAF7F1] border-y sm:border border-[#DDD2C0] p-5 sm:p-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-[#DDD2C0] pb-5">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
                {lang === 'hi' ? 'संपूर्ण मानचित्र' : 'Regional Atlas'}
              </p>
              <h2
                id="all-districts-heading"
                className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
              >
                {lang === 'hi'
                  ? 'सभी 42 यूपी शिल्प जिले खोजें'
                  : 'Browse All 42 UP Craft Districts'}
              </h2>
              <p className="mt-1 text-sm text-[#635A50]">{t.sectionAllDistrictsSub}</p>
            </div>

            <div className="w-full md:w-72">
              <label htmlFor="district-atlas-search" className="sr-only">
                {lang === 'hi' ? 'जिला खोजें' : 'Filter districts'}
              </label>
              <div className="flex items-center bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm px-3 focus-within:ring-2 focus-within:ring-[#1E2852]">
                <Search className="w-4 h-4 text-[#635A50] shrink-0" aria-hidden="true" />
                <input
                  id="district-atlas-search"
                  type="search"
                  value={districtQuery}
                  onChange={(e) => setDistrictQuery(e.target.value)}
                  placeholder={
                    lang === 'hi' ? 'जिला नाम लिखें (जैसे आगरा)...' : 'Filter by district name...'
                  }
                  className="w-full min-h-[44px] px-2.5 text-sm bg-transparent text-[#1F1B18] placeholder:text-[#635A50] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {filteredDistricts.length === 0 ? (
            <p className="text-sm text-[#635A50] py-4 text-center">
              {lang === 'hi'
                ? 'इस नाम से कोई जिला नहीं मिला।'
                : 'No districts matched that filter.'}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-5 gap-y-1">
              {filteredDistricts.map((district) => {
                const count = giCountMap.get(district);
                const label = getDistrictLabel(district, lang, DISTRICT_HINDI_MAP);
                return (
                  <Link
                    key={district}
                    to={`/products?district=${encodeURIComponent(district)}`}
                    className="min-h-[44px] py-2 border-b border-[#DDD2C0]/70 hover:border-[#9E4B32] flex items-center justify-between gap-2 text-sm group transition-colors"
                  >
                    <span className="text-[#1F1B18] group-hover:text-[#1E2852] truncate transition-colors">
                      {label}
                    </span>
                    {count !== undefined && (
                      <span className="text-xs text-[#9A7434] font-medium tabular-nums shrink-0">
                        {count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 8. Three-Step Commissioning Flow */}
      <section aria-labelledby="how-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="border-t border-[#DDD2C0] pt-10 sm:pt-12">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
                {lang === 'hi' ? 'ऑर्डर प्रक्रिया' : 'Commissioning Flow'}
              </p>
              <h2
                id="how-heading"
                className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
              >
                {t.sectionHowItWorks}
              </h2>
            </div>
            <Link
              to="/order"
              className="min-h-[48px] px-6 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap self-start sm:self-auto rounded-sm transition-colors"
            >
              <span>{t.heroCta}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
            <div className="border-t border-[#9A7434]/60 pt-4">
              <p className="font-display text-3xl text-[#9A7434] font-semibold leading-none tabular-nums">
                01
              </p>
              <h3 className="mt-3 font-display text-xl font-semibold text-[#1F1B18]">
                {lang === 'hi' ? 'अपनी ज़रूरत बताएँ' : 'Tell'}
              </h3>
              <p className="mt-2 text-sm sm:text-[15px] text-[#635A50] leading-relaxed">
                {t.step1Body}
              </p>
            </div>
            <div className="border-t border-[#9A7434]/60 pt-4">
              <p className="font-display text-3xl text-[#9A7434] font-semibold leading-none tabular-nums">
                02
              </p>
              <h3 className="mt-3 font-display text-xl font-semibold text-[#1F1B18]">
                {lang === 'hi' ? 'हम कार्यशाला मिलाते हैं' : 'We match'}
              </h3>
              <p className="mt-2 text-sm sm:text-[15px] text-[#635A50] leading-relaxed">
                {t.step2Body}
              </p>
            </div>
            <div className="border-t border-[#9A7434]/60 pt-4">
              <p className="font-display text-3xl text-[#9A7434] font-semibold leading-none tabular-nums">
                03
              </p>
              <h3 className="mt-3 font-display text-xl font-semibold text-[#1F1B18]">
                {lang === 'hi' ? 'बैच QR से ट्रैक करें' : 'Track with batch QR'}
              </h3>
              <p className="mt-2 text-sm sm:text-[15px] text-[#635A50] leading-relaxed">
                {t.step3Body}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Producer & GI Manufacturer Console Callout */}
      <section aria-labelledby="producer-callout-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#1E2852] text-[#FAF7F1] p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-3">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#E09F24] font-semibold">
              {lang === 'hi' ? 'कारीगर व GI निर्माता मंच' : 'Workshop & GI Manufacturer Console'}
            </p>
            <h2
              id="producer-callout-heading"
              className="font-display text-2xl sm:text-4xl font-semibold leading-tight text-[#FAF7F1] [text-wrap:balance]"
            >
              {lang === 'hi'
                ? 'बोलकर और फ़ोटो खींचकर अपनी कार्यशाला जोड़ें'
                : 'List your workshop in Hindi or English by voice and photo'}
            </h2>
            <p className="text-sm sm:text-[15px] text-[#FAF7F1]/80 leading-relaxed max-w-2xl">
              {lang === 'hi'
                ? 'कारीगर सीधे अपनी तैयार मात्रा, तैयारी के दिन और कीमत अपडेट कर सकते हैं। नोट: वर्तमान सूची में दर्शाई कार्यशालाएँ Sample data हैं और अभी सत्यापित नहीं (Not Yet Verified) हैं।'
                : 'Producers and GI manufacturers can publish crafts, upload workshop photos, and update ready stock and lead times. Note: seeded workshops shown here are Sample data and Not Yet Verified.'}
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
            {canUploadListings ? (
              <>
                <Link
                  to="/producer"
                  className="min-h-[48px] px-6 bg-[#E09F24] hover:bg-[#c98d1d] text-[#1F1B18] text-sm font-semibold inline-flex items-center justify-center gap-2 rounded-sm transition-colors whitespace-nowrap"
                >
                  <Hammer className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'कारीगर स्टूडियो खोलें' : 'Open Producer Studio'}</span>
                </Link>
                <Link
                  to="/seller/dashboard"
                  className="min-h-[44px] px-5 border border-[#FAF7F1]/35 hover:border-[#FAF7F1] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 rounded-sm transition-colors whitespace-nowrap"
                >
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'विक्रेता डैशबोर्ड' : 'Seller Dashboard'}</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login/producer"
                  className="min-h-[48px] px-6 bg-[#E09F24] hover:bg-[#c98d1d] text-[#1F1B18] text-sm font-semibold inline-flex items-center justify-center gap-2 rounded-sm transition-colors whitespace-nowrap"
                >
                  <Hammer className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'निर्माता / विक्रेता लॉगिन' : 'Producer Sign In'}</span>
                </Link>
                <Link
                  to="/business/register"
                  className="min-h-[44px] px-5 border border-[#FAF7F1]/35 hover:border-[#FAF7F1] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 rounded-sm transition-colors whitespace-nowrap"
                >
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'व्यवसाय प्रोफ़ाइल बनाएँ' : 'Register Business Profile'}</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 10. Calm Hairline FAQ Accordion */}
      <section aria-labelledby="faq-heading" className="max-w-7xl mx-auto px-4 sm:px-6 pb-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 border-t border-[#DDD2C0] pt-10 sm:pt-12">
          <div className="lg:col-span-4 space-y-3">
            <h2
              id="faq-heading"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
            >
              {t.sectionFaqHeading}
            </h2>
            <p className="text-sm sm:text-[15px] text-[#635A50] leading-relaxed">
              {t.sectionFaqSubtitle}
            </p>
            <button
              type="button"
              onClick={() => openSahayakWithQuestion()}
              className="mt-2 min-h-[48px] px-5 border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm cursor-pointer transition-colors"
            >
              <MessageCircleQuestion className="w-4 h-4" aria-hidden="true" />
              <span>{t.sectionFaqOpenChat}</span>
            </button>
          </div>

          <div className="lg:col-span-8 divide-y divide-[#DDD2C0] border-t border-b border-[#DDD2C0]">
            {t.faqItems.map((item, idx) => {
              const isExpanded = openFaqIndex === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setOpenFaqIndex(isExpanded ? null : idx)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left font-medium text-[15px] sm:text-base text-[#1F1B18] hover:text-[#1E2852] cursor-pointer transition-colors"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#9A7434] transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isExpanded && (
                    <p className="mt-3 text-sm sm:text-[15px] text-[#635A50] leading-relaxed max-w-2xl">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
