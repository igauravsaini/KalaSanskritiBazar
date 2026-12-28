import { useMemo, useState } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { STUDIO_IMAGES } from '../data/seedData';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { getDistrictLabel } from '../lib/i18n';
import { Link } from '../lib/router';
import type { CraftCategory } from '../types/catalog';

const TRENDING_FILTERS: Array<'all' | CraftCategory> = [
  'all',
  'textile',
  'brass',
  'pottery',
  'music',
  'food',
  'metal',
  'stone',
  'craft',
];

export function TrendingPage() {
  const { lang, t } = useLanguage();
  const { products, catalogCounts } = useCatalog();
  const [filterCat, setFilterCat] = useState<'all' | CraftCategory>('all');

  const trendingItems = useMemo(() => {
    const curated = products.filter((item) => item.isTrending);
    if (filterCat === 'all') return curated;
    return curated.filter((item) => item.category === filterCat);
  }, [products, filterCat]);

  const topDistricts = useMemo(() => {
    return Array.from(catalogCounts.byDistrict.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8);
  }, [catalogCounts.byDistrict]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
        <Link to="/" className="hover:text-[#1E2852] transition-colors">
          {t.breadcrumbHome}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="text-[#1F1B18] font-medium">{t.breadcrumbTrending}</span>
      </nav>

      {/* Editorial Heading */}
      <div className="space-y-2 border-b border-[#DDD2C0] pb-6">
        <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
          {lang === 'hi' ? 'चयनित झलकियाँ' : 'Curated Highlights'}
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#1F1B18] leading-tight">
          {t.trendingTitle}
        </h1>
        <p className="text-[15px] sm:text-base text-[#635A50] max-w-2xl leading-relaxed">
          {t.trendingSubtitle}
        </p>
      </div>

      {/* Varanasi 23-GI Editorial Spotlight */}
      <div className="bg-[#FAF7F1] border border-[#DDD2C0] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center space-y-4">
          <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#9E4B32]">
            {t.trendingRankPrefix} 01 · {getDistrictLabel('Varanasi', lang, DISTRICT_HINDI_MAP)}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18] leading-tight">
            {t.trendingVaranasiTitle}
          </h2>
          <p className="text-[15px] text-[#635A50] leading-relaxed max-w-lg">
            {t.trendingVaranasiSubtitle}
          </p>
          <div className="pt-2">
            <Link
              to="/products?district=Varanasi"
              className="min-h-[48px] px-6 py-2.5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm tracking-wide font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>{t.trendingVaranasiCta}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="lg:col-span-6 bg-[#ECE4D6] min-h-[240px]">
          <img
            src={STUDIO_IMAGES.varanasiLoom}
            alt={t.trendingVaranasiTitle}
            width={900}
            height={675}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover aspect-[4/3] lg:aspect-auto"
          />
        </div>
      </div>

      {/* Hairline-Ruled Multi-GI District Ranking */}
      <section aria-labelledby="top-clusters-heading" className="space-y-4">
        <h2
          id="top-clusters-heading"
          className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
        >
          {t.trendingTopClustersHeading}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2 border-t border-[#DDD2C0]">
          {topDistricts.map(([district, count], idx) => (
            <Link
              key={district}
              to={`/products?district=${encodeURIComponent(district)}`}
              className="group py-4 border-b border-[#DDD2C0] hover:border-[#9E4B32] flex flex-col justify-between transition-colors"
            >
              <p className="font-display text-2xl font-semibold text-[#9A7434] tabular-nums leading-none">
                {String(idx + 1).padStart(2, '0')}
              </p>
              <p className="mt-2 font-display text-xl font-semibold text-[#1F1B18] group-hover:text-[#1E2852] truncate transition-colors">
                {getDistrictLabel(district, lang, DISTRICT_HINDI_MAP)}
              </p>
              <p className="text-xs text-[#635A50] tabular-nums">
                {count} {t.districtCountSuffix}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Filterable Trending Picks */}
      <section aria-labelledby="trending-picks-heading" className="space-y-6 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[#DDD2C0] pb-4">
          <h2
            id="trending-picks-heading"
            className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1B18]"
          >
            {t.trendingPicksHeading}
          </h2>
          <Link
            to="/products"
            className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434] hover:text-[#9E4B32] hover:border-[#9E4B32] whitespace-nowrap"
          >
            {t.sectionViewAll}
          </Link>
        </div>

        <div
          className="flex items-center gap-5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label={t.filterCategory}
        >
          {TRENDING_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`min-h-[44px] py-1.5 text-sm border-b-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#1E2852] ${
                filterCat === cat
                  ? 'border-[#1E2852] text-[#1E2852] font-semibold'
                  : 'border-transparent text-[#635A50] hover:text-[#1F1B18]'
              }`}
            >
              {cat === 'all' ? t.filterAll : t.categories[cat]}
            </button>
          ))}
        </div>

        {trendingItems.length === 0 ? (
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center">
            <p className="text-base text-[#635A50]">{t.noProductsMatch}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-7 sm:gap-y-10">
            {trendingItems.map((product, idx) => (
              <div key={product.id} className="flex flex-col">
                <ProductCard product={product} priority={idx < 4} />
                {(lang === 'hi' ? product.trendingTagHi : product.trendingTag) && (
                  <p className="mt-1.5 text-[11px] uppercase tracking-[0.08em] text-[#9A7434] font-medium">
                    {lang === 'hi' ? product.trendingTagHi : product.trendingTag}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
