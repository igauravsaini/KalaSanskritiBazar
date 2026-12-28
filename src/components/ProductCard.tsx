import { Bookmark, Layers, Scale } from 'lucide-react';
import { useBuyMode } from '../context/BuyModeContext';
import { useCatalog } from '../context/CatalogContext';
import { useCompare } from '../context/CompareContext';
import { useLanguage } from '../context/LanguageContext';
import { useMultiSupplierCart } from '../context/MultiSupplierCartContext';
import { useSaved } from '../context/SavedContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatInr, formatNumber, interpolate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { Link } from '../lib/router';
import type { Product } from '../types/catalog';
import { CraftMedia } from './CraftMedia';

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const { lang, t } = useLanguage();
  const { mode } = useBuyMode();
  const { producerById } = useCatalog();
  const { isSelected, toggleItem } = useCompare();
  const { isSaved, toggleSaved } = useSaved();
  const { addProduct, hasProduct } = useMultiSupplierCart();

  const displayName = lang === 'hi' ? product.nameHi : product.name;
  const districtLabel = getDistrictLabel(product.district, lang, DISTRICT_HINDI_MAP);
  const compared = isSelected(product.id);
  const saved = isSaved(product.id);
  const inDraft = hasProduct(product.id);
  const producer = producerById.get(product.producerId);
  const splitReady = product.available >= 10;
  const detailHref = `/products/${encodeURIComponent(product.id)}`;
  const quickOrderHref = `/order?category=${encodeURIComponent(product.category)}&product=${encodeURIComponent(product.id)}&mode=${mode}`;

  return (
    <article className="group flex flex-col h-full bg-transparent pb-4 border-b border-[#DDD2C0] hover:border-[#9E4B32] transition-colors">
      <Link
        to={detailHref}
        className="block relative overflow-hidden border border-[#DDD2C0]/80 bg-[#ECE4D6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E2852]"
      >
        <CraftMedia
          src={product.imageUrl}
          alt={displayName}
          category={product.category}
          district={product.district}
          aspectClass="aspect-[4/3]"
          priority={priority}
        />
      </Link>

      <div className="flex flex-col flex-1 pt-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] uppercase tracking-[0.09em] text-[#635A50] leading-snug min-w-0 pt-1">
            <span>{districtLabel}</span>
            <span aria-hidden="true" className="mx-1.5 text-[#9A7434]">
              ·
            </span>
            <span className={product.isGiLogo ? 'font-semibold text-[#9A7434]' : 'text-[#635A50]'}>
              {product.isGiLogo ? t.giLogoLabel : lang === 'hi' ? 'GI / ODOP' : 'GI / ODOP'}
            </span>
          </p>

          <button
            type="button"
            onClick={() => void toggleSaved(product.id)}
            aria-label={
              saved
                ? lang === 'hi'
                  ? 'सहेजी सूची से हटाएँ'
                  : 'Remove from saved list'
                : lang === 'hi'
                  ? 'सूची में सहेजें'
                  : 'Save craft'
            }
            aria-pressed={saved}
            className={`min-h-[40px] min-w-[40px] -mr-2 -mt-1 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#1E2852] ${
              saved ? 'text-[#9E4B32]' : 'text-[#635A50] hover:text-[#1E2852]'
            }`}
          >
            <Bookmark
              className="w-4 h-4"
              strokeWidth={1.7}
              fill={saved ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        </div>

        <Link
          to={detailHref}
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E2852]"
        >
          <h3 className="font-display text-[19px] sm:text-[21px] font-semibold text-[#1F1B18] group-hover:text-[#1E2852] leading-snug line-clamp-2 transition-colors">
            {displayName}
          </h3>
        </Link>

        <div className="mt-auto pt-3 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[16px] font-semibold text-[#1F1B18] tabular-nums">
                {formatInr(product.priceInr)}
              </span>
              <span className="text-xs text-[#635A50]">{t.perPiece}</span>
            </div>
            <span className="text-xs text-[#635A50] tabular-nums">
              {interpolate(t.readyInDays, { days: product.leadDays })}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[#ECE4D6]">
            <span className="text-xs text-[#635A50] tabular-nums min-w-0 truncate">
              {formatNumber(product.available)} {lang === 'hi' ? 'नग' : 'pcs'}
              {splitReady && mode === 'bulk' && (
                <>
                  <span aria-hidden="true" className="mx-1 text-[#9A7434]">
                    ·
                  </span>
                  <span className="text-[#1E2852] font-medium">
                    {lang === 'hi' ? 'स्प्लिट-रेडी' : 'Split-ready'}
                  </span>
                </>
              )}
              {splitReady && mode === 'retail' && (
                <>
                  <span aria-hidden="true" className="mx-1 text-[#9A7434]">
                    ·
                  </span>
                  <span className="text-[#1E2852] font-medium">
                    {lang === 'hi' ? 'थोक उपलब्ध' : 'Split-ready'}
                  </span>
                </>
              )}
            </span>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => addProduct(product, producer, mode === 'bulk' ? Math.max(10, product.minimumOrderQuantity ?? 10) : 1)}
                aria-label={lang === 'hi' ? 'ड्राफ्ट में जोड़ें' : 'Add to multi-supplier draft'}
                className={`min-h-[36px] px-1.5 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#1E2852] ${
                  inDraft
                    ? 'text-[#9E4B32] font-semibold'
                    : 'text-[#1E2852] hover:text-[#9E4B32]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {inDraft
                    ? (lang === 'hi' ? 'ड्राफ्ट में' : 'In Draft')
                    : (lang === 'hi' ? '+ ड्राफ्ट' : '+ Draft')}
                </span>
              </button>
              <Link
                to={quickOrderHref}
                className="min-h-[36px] px-1.5 text-xs font-medium text-[#1E2852] hover:text-[#9E4B32] inline-flex items-center transition-colors focus-visible:outline-2 focus-visible:outline-[#1E2852]"
              >
                {mode === 'bulk'
                  ? lang === 'hi'
                    ? 'थोक'
                    : 'Bulk'
                  : lang === 'hi'
                    ? 'लें'
                    : 'Order'}
              </Link>
              <button
                type="button"
                onClick={() => toggleItem(product.id)}
                aria-pressed={compared}
                aria-label={
                  compared
                    ? lang === 'hi'
                      ? 'तुलना से हटाएँ'
                      : 'Remove from compare'
                    : lang === 'hi'
                      ? 'तुलना में जोड़ें'
                      : 'Add to compare'
                }
                className={`min-h-[36px] px-1.5 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#1E2852] ${
                  compared
                    ? 'text-[#FAF7F1] bg-[#1E2852] rounded-sm'
                    : 'text-[#635A50] hover:text-[#1E2852]'
                }`}
              >
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">
                  {compared
                    ? lang === 'hi'
                      ? 'जुड़ा'
                      : 'Added'
                    : lang === 'hi'
                      ? 'तुलना'
                      : 'Compare'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
