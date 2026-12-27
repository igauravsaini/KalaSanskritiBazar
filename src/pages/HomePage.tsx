import { useState } from 'react';
import { ArrowRight, ChevronDown, MessageCircleQuestion } from 'lucide-react';
import { CatalogStatusBanner } from '../components/CatalogStatusBanner';
import { CategoryIconGlyph } from '../components/CraftMedia';
import { HeroCarousel } from '../components/HeroCarousel';
import { ProductCard } from '../components/ProductCard';
import { openSahayakWithQuestion } from '../components/SahayakChat';
import { StatusText } from '../components/StatusText';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { STUDIO_IMAGES } from '../data/seedData';
import {
  ALL_DISTRICTS,
  DISTRICT_HINDI_MAP,
} from '../data/upGiDirectory';
import { getDistrictLabel } from '../lib/i18n';
import { Link } from '../lib/router';
import type { CraftCategory } from '../types/catalog';

const CATEGORY_ORDER: CraftCategory[] = [
  'brass',
  'metal',
  'glass',
  'wood',
  'perfume',
  'pottery',
  'textile',
  'stone',
  'food',
  'music',
  'leather',
  'craft',
];

const SECONDARY_CLUSTERS = [
  { district: 'Moradabad', image: STUDIO_IMAGES.artisanHands, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Azamgarh', image: STUDIO_IMAGES.nizamabadClay, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Lucknow', image: STUDIO_IMAGES.lucknowChikankari, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Kannauj', image: STUDIO_IMAGES.attarFlacon, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Saharanpur', image: STUDIO_IMAGES.woodBox, stateEn: 'Uttar Pradesh', stateHi: 'उत्तर प्रदेश' },
  { district: 'Jaipur', image: STUDIO_IMAGES.jaipurPottery, stateEn: 'Rajasthan', stateHi: 'राजस्थान' },
] as const;

export function HomePage() {
  const { lang, t } = useLanguage();
  const { products, catalogCounts, loading, error, refresh } = useCatalog();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const giCountMap = catalogCounts.byDistrict;

  // Showcase 4 warm editorial picks spanning Moradabad, Varanasi, Azamgarh, Lucknow
  const featuredIds = ['item-brass-4', 'item-textile-1', 'gi-nizamabad-black-pottery', 'item-brass-3'];
  const featuredProducts = featuredIds
    .map((id) => products.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const varanasiCount = giCountMap.get('Varanasi') ?? 23;

  return (
    <div className="space-y-14 sm:space-y-20">
      <CatalogStatusBanner />

      {/* Editorial Hero Carousel */}
      <HeroCarousel />

      {/* Open Hairline-Ruled 12-Category Index */}
      <section aria-labelledby="categories-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#DDD2C0]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
              {lang === 'hi' ? 'शिल्प अनुक्रमणिका' : 'Craft Index'}
            </p>
            <h2
              id="categories-heading"
              className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
            >
              {t.sectionCategories}
            </h2>
          </div>
          <Link
            to="/products"
            className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434] hover:text-[#9E4B32] hover:border-[#9E4B32] whitespace-nowrap shrink-0 transition-colors"
          >
            {t.sectionViewAll}
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 divide-y sm:divide-y divide-[#DDD2C0] border-b border-[#DDD2C0]">
          {CATEGORY_ORDER.map((category) => (
            <Link
              key={category}
              to={`/products?category=${category}`}
              className="group py-4 sm:py-5 pr-4 sm:pr-6 flex items-start gap-3.5 hover:bg-[#FAF7F1]/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E2852]"
            >
              <CategoryIconGlyph
                category={category}
                className="w-5 h-5 mt-0.5 text-[#9A7434] group-hover:text-[#1E2852] shrink-0 transition-colors"
              />
              <div className="min-w-0">
                <p className="font-display text-lg font-semibold text-[#1F1B18] group-hover:text-[#1E2852] leading-tight transition-colors">
                  {t.categories[category]}
                </p>
                <p className="text-xs text-[#635A50] mt-1 truncate">{t.categorySub[category]}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Asymmetric Featured Heritage Clusters Mosaic */}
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
              {t.sectionDistricts}
            </h2>
          </div>
          <Link
            to="/trending"
            className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434] hover:text-[#9E4B32] hover:border-[#9E4B32] whitespace-nowrap shrink-0 transition-colors"
          >
            {t.sectionViewTrending}
          </Link>
        </div>

        {/* Asymmetric 12-col Lead + Secondary Grid */}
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

      {/* Featured Workshop Picks */}
      <section aria-labelledby="featured-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-baseline justify-between gap-4 pb-4 mb-6 border-b border-[#DDD2C0]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
              {lang === 'hi' ? 'चयनित कृतियाँ' : 'Curated Editions'}
            </p>
            <h2
              id="featured-heading"
              className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
            >
              {t.sectionFeatured}
            </h2>
          </div>
          <Link
            to="/products"
            className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434] hover:text-[#9E4B32] hover:border-[#9E4B32] whitespace-nowrap shrink-0 transition-colors"
          >
            {t.sectionViewAll}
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

        {!loading && !error && featuredProducts.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-7">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Complete 42+ GI Districts Directory on Warm Handmade Paper */}
      <section aria-labelledby="all-districts-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#FAF7F1] border-y sm:border border-[#DDD2C0] p-6 sm:p-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[#DDD2C0] pb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
                {lang === 'hi' ? 'संपूर्ण मानचित्र' : 'Regional Atlas'}
              </p>
              <h2
                id="all-districts-heading"
                className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
              >
                {t.sectionAllDistrictsHeading}
              </h2>
              <p className="mt-1 text-sm text-[#635A50]">{t.sectionAllDistrictsSub}</p>
            </div>
            <Link
              to="/products"
              className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434] hover:text-[#9E4B32] hover:border-[#9E4B32] whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {t.sectionViewAll}
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-5 gap-y-1">
            {ALL_DISTRICTS.map((district) => {
              const count = giCountMap.get(district);
              const label = getDistrictLabel(district, lang, DISTRICT_HINDI_MAP);
              return (
                <Link
                  key={district}
                  to={`/products?district=${encodeURIComponent(district)}`}
                  className="py-2.5 border-b border-[#DDD2C0]/70 hover:border-[#9E4B32] flex items-center justify-between gap-2 text-sm group transition-colors"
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
        </div>
      </section>

      {/* Three-step Editorial Process */}
      <section aria-labelledby="how-heading" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="border-t border-[#DDD2C0] pt-10 sm:pt-12">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
            <h2
              id="how-heading"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
            >
              {t.sectionHowItWorks}
            </h2>
            <Link
              to="/order"
              className="min-h-[44px] px-5 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap self-start sm:self-auto transition-colors"
            >
              <span>{t.heroCta}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
            <div className="border-t border-[#9A7434]/60 pt-4">
              <p className="font-display text-3xl text-[#9A7434] font-semibold leading-none">01</p>
              <h3 className="mt-3 font-display text-xl font-semibold text-[#1F1B18]">
                {t.step1Title.replace(/^\d+\.\s*/, '')}
              </h3>
              <p className="mt-2 text-sm sm:text-[15px] text-[#635A50] leading-relaxed">
                {t.step1Body}
              </p>
            </div>
            <div className="border-t border-[#9A7434]/60 pt-4">
              <p className="font-display text-3xl text-[#9A7434] font-semibold leading-none">02</p>
              <h3 className="mt-3 font-display text-xl font-semibold text-[#1F1B18]">
                {t.step2Title.replace(/^\d+\.\s*/, '')}
              </h3>
              <p className="mt-2 text-sm sm:text-[15px] text-[#635A50] leading-relaxed">
                {t.step2Body}
              </p>
            </div>
            <div className="border-t border-[#9A7434]/60 pt-4">
              <p className="font-display text-3xl text-[#9A7434] font-semibold leading-none">03</p>
              <h3 className="mt-3 font-display text-xl font-semibold text-[#1F1B18]">
                {t.step3Title.replace(/^\d+\.\s*/, '')}
              </h3>
              <p className="mt-2 text-sm sm:text-[15px] text-[#635A50] leading-relaxed">
                {t.step3Body}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Calm Hairline FAQ Accordion */}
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
              className="mt-2 min-h-[44px] px-4 border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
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
                    className="w-full flex items-center justify-between gap-4 text-left font-medium text-[15px] sm:text-base text-[#1F1B18] hover:text-[#1E2852] cursor-pointer transition-colors"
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
