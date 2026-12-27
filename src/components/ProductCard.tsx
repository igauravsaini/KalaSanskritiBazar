import { Bookmark, Scale } from 'lucide-react';
import { useCompare } from '../context/CompareContext';
import { useLanguage } from '../context/LanguageContext';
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
  const { isSelected, toggleItem } = useCompare();
  const { isSaved, toggleSaved } = useSaved();

  const displayName = lang === 'hi' ? product.nameHi : product.name;
  const districtLabel = getDistrictLabel(product.district, lang, DISTRICT_HINDI_MAP);
  const compared = isSelected(product.id);
  const saved = isSaved(product.id);
  const splitReady = product.available >= 10;

  return (
    <article className="group flex flex-col h-full bg-transparent pb-4 border-b border-[#DDD2C0] hover:border-[#9E4B32] transition-colors">
      <Link
        to={`/products/${encodeURIComponent(product.id)}`}
        className="block relative overflow-hidden border border-[#DDD2C0]/70 bg-[#ECE4D6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E2852]"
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

      <div className="flex flex-col flex-1 pt-3.5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#635A50] leading-snug min-w-0">
            <span>{districtLabel}</span>
            {product.isGiLogo ? (
              <>
                <span aria-hidden="true" className="mx-1.5 text-[#9A7434]">
                  ·
                </span>
                <span className="font-semibold text-[#9A7434]">{t.giLogoLabel}</span>
              </>
            ) : (
              <>
                <span aria-hidden="true" className="mx-1.5 text-[#9A7434]">
                  ·
                </span>
                <span className="text-[#635A50]">
                  {lang === 'hi' ? 'GI शिल्प' : 'GI tag'}
                </span>
              </>
            )}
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
            className={`min-h-[28px] min-w-[28px] -mt-0.5 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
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
          to={`/products/${encodeURIComponent(product.id)}`}
          className="mt-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E2852]"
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

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#ECE4D6]">
            <span className="text-xs text-[#635A50] tabular-nums">
              {formatNumber(product.available)} {lang === 'hi' ? 'नग' : 'pcs'}
              {splitReady && (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-[#9A7434]">
                    ·
                  </span>
                  <span className="text-[#1E2852] font-medium">
                    {lang === 'hi' ? 'स्प्लिट-रेडी' : 'Split-ready'}
                  </span>
                </>
              )}
            </span>

            <button
              type="button"
              onClick={() => toggleItem(product.id)}
              aria-pressed={compared}
              className={`min-h-[32px] px-2 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                compared
                  ? 'text-[#FAF7F1] bg-[#1E2852] rounded-sm'
                  : 'text-[#635A50] hover:text-[#1E2852]'
              }`}
            >
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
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
    </article>
  );
}
