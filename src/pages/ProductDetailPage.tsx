import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronRight,
  Clock,
  MessageCircleQuestion,
  Minus,
  Package,
  Plus,
  Scale,
  Star,
} from 'lucide-react';
import { CraftMedia } from '../components/CraftMedia';
import { openSahayakWithQuestion } from '../components/SahayakChat';
import { StatusText } from '../components/StatusText';
import { useCatalog } from '../context/CatalogContext';
import { useCompare } from '../context/CompareContext';
import { useLanguage } from '../context/LanguageContext';
import { useSaved } from '../context/SavedContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatInr, formatNumber, formatShortDate, interpolate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { Link } from '../lib/router';

interface ProductDetailPageProps {
  productId: string;
}

type OrderMode = 'retail' | 'bulk';

export function ProductDetailPage({ productId }: ProductDetailPageProps) {
  const { lang, t } = useLanguage();
  const { products, producerById, loading, error, refresh } = useCatalog();
  const { isSaved, toggleSaved } = useSaved();
  const { isSelected, toggleItem } = useCompare();

  const [mode, setMode] = useState<OrderMode>('bulk');
  const [quantity, setQuantity] = useState<number>(50);

  const decodedId = decodeURIComponent(productId);
  const product = products.find((item) => item.id === decodedId);
  const producer = product ? producerById.get(product.producerId) : undefined;

  const switchMode = (nextMode: OrderMode) => {
    setMode(nextMode);
    if (nextMode === 'retail') {
      setQuantity((q) => (q > 10 ? 2 : Math.max(1, q)));
    } else {
      setQuantity((q) => (q < 10 ? 50 : q));
    }
  };

  const adjustQty = (delta: number) => {
    setQuantity((q) => {
      if (mode === 'retail') {
        return Math.min(10, Math.max(1, q + delta));
      }
      return Math.min(100_000, Math.max(10, q + delta));
    });
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-6" aria-busy="true">
        <div className="h-3 w-48 bg-[#ECE4D6] animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 aspect-[4/3] bg-[#ECE4D6] animate-pulse" />
          <div className="lg:col-span-6 space-y-4">
            <div className="h-9 w-3/4 bg-[#ECE4D6] animate-pulse" />
            <div className="h-10 w-1/3 bg-[#ECE4D6] animate-pulse" />
            <div className="h-28 w-full bg-[#ECE4D6] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-12">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-3">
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
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-12">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {t.detailNotFoundTitle}
          </h1>
          <p className="text-base text-[#635A50]">{t.detailNotFoundBody}</p>
          <Link
            to="/products"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 border border-[#1E2852] text-[#1E2852] font-medium hover:bg-[#1E2852] hover:text-[#FAF7F1] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.detailBackToProducts}</span>
          </Link>
        </div>
      </div>
    );
  }

  const displayName = lang === 'hi' ? product.nameHi : product.name;
  const displayStory = lang === 'hi' ? product.storyHi : product.story;
  const producerName = producer ? (lang === 'hi' ? producer.nameHi : producer.name) : '';
  const districtLabel = getDistrictLabel(product.district, lang, DISTRICT_HINDI_MAP);
  const stateLabel =
    product.district === 'Jaipur'
      ? lang === 'hi'
        ? 'राजस्थान'
        : 'Rajasthan'
      : lang === 'hi'
        ? 'उत्तर प्रदेश'
        : 'Uttar Pradesh';
  const giNoteText = lang === 'hi' ? product.giNoteHi : product.giNote;
  const saved = isSaved(product.id);
  const compared = isSelected(product.id);

  const orderHref = `/order?category=${encodeURIComponent(product.category)}&product=${encodeURIComponent(product.id)}&mode=${mode}&quantity=${quantity}`;
  const ctaLabel =
    mode === 'retail'
      ? lang === 'hi'
        ? `रिटेल ऑर्डर करें (${quantity} नग)`
        : `Order Retail (${quantity} pcs)`
      : lang === 'hi'
        ? `थोक ऑर्डर / विभाजन (${quantity} नग)`
        : `Split Bulk Order (${quantity} pcs)`;

  const askPrompt =
    lang === 'hi'
      ? `${product.nameHi} (${districtLabel}) की कीमत और तैयारी समय के बारे में बताएँ।`
      : `Tell me about ordering ${product.name} from ${product.district} (pricing, lead time).`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-7">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
        <Link to="/" className="hover:text-[#1E2852] transition-colors">
          {t.breadcrumbHome}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <Link
          to={`/products?category=${encodeURIComponent(product.category)}`}
          className="hover:text-[#1E2852] transition-colors"
        >
          {t.categories[product.category]}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="text-[#1F1B18] font-medium truncate max-w-[220px] sm:max-w-md">
          {displayName}
        </span>
      </nav>

      {/* Monograph 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-6 lg:sticky lg:top-24 border border-[#DDD2C0] bg-[#ECE4D6] overflow-hidden">
          <CraftMedia
            src={product.imageUrl}
            alt={displayName}
            category={product.category}
            district={product.district}
            aspectClass="aspect-[4/3]"
            priority
          />
        </div>

        <div className="lg:col-span-6 space-y-7">
          <div className="space-y-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
              <span>{t.categories[product.category]}</span>
              <span aria-hidden="true" className="mx-2 text-[#9A7434]">
                ·
              </span>
              <span>{districtLabel}</span>
              {product.isGiLogo && (
                <>
                  <span aria-hidden="true" className="mx-2 text-[#9A7434]">
                    ·
                  </span>
                  <span className="text-[#9A7434]">{t.giLogoLabel}</span>
                </>
              )}
            </p>

            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#1F1B18] leading-[1.1]">
              {displayName}
            </h1>

            {giNoteText && (
              <p className="text-[15px] font-medium text-[#1E2852]">{giNoteText}</p>
            )}

            {/* Retail (1–10) vs Bulk (10+) Segmented Control */}
            <div className="pt-4 border-t border-[#DDD2C0] space-y-4">
              <div
                role="tablist"
                aria-label={lang === 'hi' ? 'ऑर्डर प्रकार' : 'Order type'}
                className="grid grid-cols-2 border border-[#DDD2C0] bg-[#FAF7F1] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'retail'}
                  onClick={() => switchMode('retail')}
                  className={`min-h-[44px] px-3 text-sm font-medium transition-colors cursor-pointer ${
                    mode === 'retail'
                      ? 'bg-[#1E2852] text-[#FAF7F1]'
                      : 'text-[#635A50] hover:text-[#1F1B18]'
                  }`}
                >
                  {lang === 'hi' ? 'रिटेल (1–10 नग)' : 'Retail (1–10 pcs)'}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'bulk'}
                  onClick={() => switchMode('bulk')}
                  className={`min-h-[44px] px-3 text-sm font-medium transition-colors cursor-pointer ${
                    mode === 'bulk'
                      ? 'bg-[#1E2852] text-[#FAF7F1]'
                      : 'text-[#635A50] hover:text-[#1F1B18]'
                  }`}
                >
                  {lang === 'hi' ? 'थोक (10+ नग)' : 'Bulk (10+ pcs)'}
                </button>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.08em] text-[#635A50]">{t.detailPriceLabel}</p>
                  <p className="mt-1 flex items-baseline gap-2">
                    <span className="font-display text-4xl font-semibold text-[#1F1B18] tabular-nums">
                      {formatInr(product.priceInr)}
                    </span>
                    <span className="text-sm text-[#635A50]">{t.perPiece}</span>
                  </p>
                </div>

                <div className="flex items-center border border-[#DDD2C0] bg-[#FAF7F1]">
                  <button
                    type="button"
                    onClick={() => adjustQty(mode === 'retail' ? -1 : -10)}
                    aria-label={lang === 'hi' ? 'मात्रा घटाएँ' : 'Decrease quantity'}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#1F1B18] hover:bg-[#ECE4D6] cursor-pointer"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    aria-label={lang === 'hi' ? 'मात्रा' : 'Quantity'}
                    min={mode === 'retail' ? 1 : 10}
                    max={mode === 'retail' ? 10 : 100000}
                    value={quantity}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      if (mode === 'retail') setQuantity(Math.min(10, Math.max(1, Math.round(val))));
                      else setQuantity(Math.min(100_000, Math.max(10, Math.round(val))));
                    }}
                    className="w-20 min-h-[44px] text-center bg-transparent text-[16px] font-semibold text-[#1F1B18] tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => adjustQty(mode === 'retail' ? 1 : 10)}
                    aria-label={lang === 'hi' ? 'मात्रा बढ़ाएँ' : 'Increase quantity'}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#1F1B18] hover:bg-[#ECE4D6] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2 bg-[#ECE4D6]/60 border border-[#DDD2C0] px-4 py-3 text-sm">
                <span className="text-[#635A50]">
                  {mode === 'retail'
                    ? lang === 'hi'
                      ? `सीधा कार्यशाला मूल्य (${quantity} नग)`
                      : `Direct workshop subtotal (${quantity} pcs)`
                    : lang === 'hi'
                      ? `अनुमानित थोक योग (${formatNumber(quantity)} नग)`
                      : `Estimated bulk subtotal (${formatNumber(quantity)} pcs)`}
                </span>
                <span className="font-display text-2xl font-semibold text-[#1E2852] tabular-nums">
                  {formatInr(product.priceInr * quantity)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[#DDD2C0]">
              <div className="flex items-start gap-2.5">
                <Package className="w-4 h-4 text-[#9A7434] mt-1 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs uppercase tracking-[0.08em] text-[#635A50]">{t.detailCapacityLabel}</p>
                  <p className="text-base font-semibold text-[#1F1B18] tabular-nums">
                    {formatNumber(product.available)} {t.availableUnits}
                  </p>
                  <p className="text-xs text-[#635A50] mt-0.5">
                    {t.detailUpdatedLabel}: {formatShortDate(product.capacityUpdatedAt, lang)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#9A7434] mt-1 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs uppercase tracking-[0.08em] text-[#635A50]">{t.detailLeadTimeLabel}</p>
                  <p className="text-base font-semibold text-[#1F1B18] tabular-nums">
                    {interpolate(t.readyInDays, { days: product.leadDays })}
                  </p>
                </div>
              </div>
            </div>

            {/* Quiet Refined Actions */}
            <div className="space-y-3 pt-3">
              <div className="hidden md:block">
                <Link
                  to={orderHref}
                  className="w-full min-h-[52px] px-6 py-3 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm uppercase tracking-wider font-medium inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E2852]"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void toggleSaved(product.id)}
                  aria-pressed={saved}
                  className={`min-h-[48px] px-4 rounded-sm border text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    saved
                      ? 'border-[#9E4B32] bg-[#FAF0EE] text-[#9E4B32]'
                      : 'border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] hover:border-[#1E2852]'
                  }`}
                >
                  <Bookmark
                    className="w-4 h-4"
                    fill={saved ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span>
                    {saved
                      ? lang === 'hi'
                        ? 'सहेजा गया'
                        : 'Saved'
                      : lang === 'hi'
                        ? 'सूची में सहेजें'
                        : 'Save to list'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleItem(product.id)}
                  aria-pressed={compared}
                  className={`min-h-[48px] px-4 rounded-sm border text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    compared
                      ? 'border-[#1E2852] bg-[#1E2852] text-[#FAF7F1]'
                      : 'border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] hover:border-[#1E2852]'
                  }`}
                >
                  <Scale className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {compared
                      ? lang === 'hi'
                        ? 'तुलना में जुड़ा'
                        : 'Comparing'
                      : lang === 'hi'
                        ? 'तुलना करें'
                        : 'Compare'}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => openSahayakWithQuestion(askPrompt)}
                className="w-full min-h-[48px] px-4 rounded-sm border border-[#1E2852] text-[#1E2852] hover:bg-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <MessageCircleQuestion className="w-4 h-4" aria-hidden="true" />
                <span>{t.detailAskAiCta}</span>
              </button>
            </div>
          </div>

          {/* Craft Story */}
          <div className="border-t border-[#DDD2C0] pt-6 space-y-2.5">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {t.detailStoryHeading}
            </h2>
            <p className="text-[16px] text-[#635A50] leading-relaxed">{displayStory}</p>
          </div>

          {/* Producer & Quiet Verification Footnote */}
          {producer && (
            <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-6 space-y-3">
              <p className="text-xs uppercase tracking-[0.12em] text-[#635A50] font-semibold">
                {t.detailProducerLabel}
              </p>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-display text-2xl font-semibold text-[#1F1B18]">{producerName}</p>
                  <p className="text-sm text-[#635A50]">
                    {getDistrictLabel(producer.district, lang, DISTRICT_HINDI_MAP)} · {stateLabel}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1F1B18] tabular-nums">
                  <Star className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
                  <span>{producer.rating.toFixed(1)} / 5</span>
                </div>
              </div>
              <p className="pt-3 border-t border-[#DDD2C0] text-xs text-[#635A50] leading-relaxed">
                {t.detailVerificationNote}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Sticky Bottom CTA Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF7F1] border-t border-[#DDD2C0] px-4 py-3">
        <Link
          to={orderHref}
          className="w-full min-h-[48px] px-5 py-2.5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm uppercase tracking-wider font-medium inline-flex items-center justify-center gap-2 transition-colors"
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
