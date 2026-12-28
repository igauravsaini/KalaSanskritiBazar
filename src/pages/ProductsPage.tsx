import { useMemo } from 'react';
import { Award, ChevronRight, FilterX, X } from 'lucide-react';
import { CatalogStatusBanner } from '../components/CatalogStatusBanner';
import { ProductCard } from '../components/ProductCard';
import { StatusText } from '../components/StatusText';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import {
  ALL_DISTRICTS,
  DISTRICT_HINDI_MAP,
} from '../data/upGiDirectory';
import { interpolate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { Link, useRouter } from '../lib/router';
import type { CraftCategory, SortOption } from '../types/catalog';

const CATEGORIES: CraftCategory[] = [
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

export function ProductsPage() {
  const { lang, t } = useLanguage();
  const { products, producerById, catalogCounts, loading, error, refresh } = useCatalog();
  const { searchParams, navigate } = useRouter();

  const giCountMap = catalogCounts.byDistrict;

  const rawCat = searchParams.get('category');
  const selectedCategory =
    rawCat && CATEGORIES.includes(rawCat as CraftCategory)
      ? (rawCat as CraftCategory)
      : null;
  const rawDist = searchParams.get('district');
  const normalizedDist =
    rawDist && rawDist.trim().toLowerCase() === 'khurja' ? 'Bulandshahr' : rawDist;
  const selectedDistrict =
    normalizedDist && ALL_DISTRICTS.includes(normalizedDist) ? normalizedDist : null;
  const giLogoOnly = searchParams.get('logo') === '1';
  const queryText = (searchParams.get('q') ?? '').trim();
  const sortOption = (searchParams.get('sort') as SortOption) || 'price_asc';

  const updateQuery = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (!value) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    const qs = next.toString();
    navigate(qs ? `/products?${qs}` : '/products', { replace: true });
  };

  const filteredProducts = useMemo(() => {
    const lowerQ = queryText.toLowerCase();
    const list = products.filter((item) => {
      if (selectedCategory && item.category !== selectedCategory) return false;
      if (selectedDistrict && item.district !== selectedDistrict) return false;
      if (giLogoOnly && !item.isGiLogo) return false;
      if (lowerQ) {
        const producer = producerById.get(item.producerId);
        const haystack = [
          item.name,
          item.nameHi,
          item.category,
          t.categories[item.category],
          item.district,
          DISTRICT_HINDI_MAP[item.district] ?? '',
          item.giNote ?? '',
          item.giNoteHi ?? '',
          item.story ?? '',
          item.storyHi ?? '',
          producer?.name ?? '',
          producer?.nameHi ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(lowerQ)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortOption) {
        case 'price_desc':
          return b.priceInr - a.priceInr;
        case 'lead_asc':
          return a.leadDays - b.leadDays || a.priceInr - b.priceInr;
        case 'rating_desc': {
          const ratingA = producerById.get(a.producerId)?.rating ?? 0;
          const ratingB = producerById.get(b.producerId)?.rating ?? 0;
          return ratingB - ratingA || a.priceInr - b.priceInr;
        }
        case 'price_asc':
        default: {
          if (a.priceInr !== b.priceInr) return a.priceInr - b.priceInr;
          const ratingA = producerById.get(a.producerId)?.rating ?? 0;
          const ratingB = producerById.get(b.producerId)?.rating ?? 0;
          return ratingB - ratingA;
        }
      }
    });
    return sorted;
  }, [
    products,
    producerById,
    selectedCategory,
    selectedDistrict,
    giLogoOnly,
    queryText,
    sortOption,
    t.categories,
  ]);

  const hasActiveFilters = Boolean(
    selectedCategory || selectedDistrict || giLogoOnly || queryText,
  );

  return (
    <div className="space-y-6">
      <CatalogStatusBanner />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 space-y-7">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
          <Link to="/" className="hover:text-[#1E2852] transition-colors">
            {t.breadcrumbHome}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="text-[#1F1B18] font-medium">
            {selectedDistrict
              ? getDistrictLabel(selectedDistrict, lang, DISTRICT_HINDI_MAP)
              : selectedCategory
                ? t.categories[selectedCategory]
                : t.breadcrumbProducts}
          </span>
        </nav>

        {/* Heading + Count + Sort */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#DDD2C0] pb-5">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18] leading-tight">
              {selectedDistrict
                ? getDistrictLabel(selectedDistrict, lang, DISTRICT_HINDI_MAP)
                : selectedCategory
                  ? t.categories[selectedCategory]
                  : t.productsHeading}
            </h1>
            <p className="mt-1.5 text-sm text-[#635A50] tabular-nums">
              {interpolate(t.productsCount, { count: filteredProducts.length })}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <label htmlFor="sort-select" className="text-xs uppercase tracking-[0.08em] font-medium text-[#635A50] whitespace-nowrap">
              {t.sortLabel}
            </label>
            <select
              id="sort-select"
              value={sortOption}
              onChange={(e) => updateQuery({ sort: e.target.value })}
              className="min-h-[44px] bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm px-3 py-2 text-[15px] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
            >
              <option value="price_asc">{t.sortPriceAsc}</option>
              <option value="price_desc">{t.sortPriceDesc}</option>
              <option value="lead_asc">{t.sortLeadAsc}</option>
              <option value="rating_desc">{t.sortRatingDesc}</option>
            </select>
          </div>
        </div>

        {/* Calm Hairline Filter Controls */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#DDD2C0]/80 pb-3" role="group" aria-label={t.filterCategory}>
            <button
              type="button"
              onClick={() => updateQuery({ category: null })}
              className={`py-1.5 text-sm border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                !selectedCategory
                  ? 'border-[#1E2852] text-[#1E2852] font-semibold'
                  : 'border-transparent text-[#635A50] hover:text-[#1F1B18]'
              }`}
            >
              {t.filterAll}
            </button>
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => updateQuery({ category })}
                className={`py-1.5 text-sm border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === category
                    ? 'border-[#1E2852] text-[#1E2852] font-semibold'
                    : 'border-transparent text-[#635A50] hover:text-[#1F1B18]'
                }`}
              >
                {t.categories[category]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <label
                htmlFor="district-select"
                className="text-xs uppercase tracking-[0.08em] font-medium text-[#635A50] whitespace-nowrap"
              >
                {t.filterDistrict}
              </label>
              <select
                id="district-select"
                value={selectedDistrict ?? ''}
                onChange={(e) => updateQuery({ district: e.target.value || null })}
                className="flex-1 sm:w-64 min-h-[44px] bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm px-3 py-2 text-[15px] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
              >
                <option value="">
                  {t.filterAll} ({ALL_DISTRICTS.length})
                </option>
                {ALL_DISTRICTS.map((district) => {
                  const count = giCountMap.get(district);
                  const label = getDistrictLabel(district, lang, DISTRICT_HINDI_MAP);
                  return (
                    <option key={district} value={district}>
                      {count !== undefined ? `${label} (${count})` : label}
                    </option>
                  );
                })}
              </select>
            </div>

            <button
              type="button"
              aria-pressed={giLogoOnly}
              onClick={() => updateQuery({ logo: giLogoOnly ? null : '1' })}
              className={`min-h-[44px] px-4 rounded-sm text-sm font-medium border inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                giLogoOnly
                  ? 'bg-[#1E2852] text-[#FAF7F1] border-[#1E2852]'
                  : 'bg-[#FAF7F1] text-[#1F1B18] border-[#DDD2C0] hover:border-[#1E2852]'
              }`}
            >
              <Award className="w-4 h-4 shrink-0 text-[#9A7434]" aria-hidden="true" />
              <span>{t.filterGiLogoOnly}</span>
            </button>

            {queryText && (
              <button
                type="button"
                onClick={() => updateQuery({ q: null })}
                className="min-h-[44px] px-3 inline-flex items-center gap-1.5 bg-[#FAF7F1] border border-[#9A7434] text-[#1F1B18] text-sm cursor-pointer"
              >
                <span>“{queryText}”</span>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => navigate('/products', { replace: true })}
                className="min-h-[44px] px-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#9E4B32] hover:underline cursor-pointer"
              >
                <FilterX className="w-4 h-4" aria-hidden="true" />
                <span>{t.clearFilters}</span>
              </button>
            )}
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-7" aria-busy="true">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
              <div key={idx} className="pb-4 border-b border-[#DDD2C0] animate-pulse">
                <div className="aspect-[4/3] bg-[#ECE4D6]" />
                <div className="mt-3 h-3 w-1/3 bg-[#ECE4D6]" />
                <div className="mt-2 h-5 w-4/5 bg-[#ECE4D6]" />
                <div className="mt-3 h-4 w-1/2 bg-[#ECE4D6]" />
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 text-center space-y-3">
            <StatusText tone="error" label={t.errorTitle} className="justify-center" />
            <p className="text-sm text-[#635A50] break-words">{error}</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="min-h-[44px] px-5 border border-[#1E2852] text-[#1E2852] font-medium cursor-pointer"
            >
              {t.errorRetry}
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filteredProducts.length === 0 && (
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-10 text-center space-y-3">
            <p className="font-display text-2xl font-semibold text-[#1F1B18]">{t.noProductsMatch}</p>
            <p className="text-sm text-[#635A50]">{t.noProductsMatchHint}</p>
            <button
              type="button"
              onClick={() => navigate('/products', { replace: true })}
              className="mt-2 min-h-[44px] px-5 border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-sm font-medium cursor-pointer transition-colors"
            >
              {t.clearFilters}
            </button>
          </div>
        )}

        {/* Open Editorial Catalog Grid */}
        {!loading && !error && filteredProducts.length > 0 && (
          <div data-lang={lang} className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-8 sm:gap-x-7 sm:gap-y-10">
            {filteredProducts.map((product, idx) => (
              <ProductCard key={product.id} product={product} priority={idx < 4} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
