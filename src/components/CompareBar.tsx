import { ArrowRight, Scale, Trash2, X } from 'lucide-react';
import { getCraftPhotoFallback } from './CraftMedia';
import { useCompare } from '../context/CompareContext';
import { useLanguage } from '../context/LanguageContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatInr, formatNumber, interpolate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { useRouter } from '../lib/router';

export function CompareBar() {
  const { items, isOpen, setOpen, removeItem, clear, maxReachedNotice } = useCompare();
  const { lang, t } = useLanguage();
  const { navigate } = useRouter();

  if (items.length === 0 && !maxReachedNotice) return null;

  return (
    <>
      {/* Max-3 gentle notice */}
      {maxReachedNotice && (
        <div
          role="status"
          className="fixed bottom-32 md:bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#1E2852] text-[#FAF7F1] px-4 py-2 text-xs font-medium border border-[#9A7434] whitespace-nowrap"
        >
          {lang === 'hi'
            ? 'एक बार में अधिकतम 3 शिल्पों की तुलना करें।'
            : 'You can compare up to 3 crafts at a time.'}
        </div>
      )}

      {/* Calm sticky bottom compare bar */}
      {items.length > 0 && !isOpen && (
        <div className="fixed bottom-16 md:bottom-0 left-0 right-0 z-30 bg-[#FAF7F1] border-t border-[#9A7434]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#1E2852] shrink-0">
                <Scale className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
                <span className="tabular-nums">
                  {lang === 'hi'
                    ? `तुलना (${items.length}/3)`
                    : `Compare (${items.length}/3)`}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-2 min-w-0 overflow-x-auto">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="inline-flex items-center gap-1.5 bg-[#ECE4D6] px-2 py-1 text-xs text-[#1F1B18] border border-[#DDD2C0] shrink-0 max-w-[180px]"
                  >
                    <span className="truncate">{lang === 'hi' ? item.nameHi : item.name}</span>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#635A50] hover:text-[#9E2F26] cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={clear}
                className="min-h-[40px] px-2.5 text-xs font-medium text-[#635A50] hover:text-[#9E2F26] cursor-pointer"
              >
                {lang === 'hi' ? 'हटाएँ' : 'Clear'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="min-h-[40px] px-4 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-xs font-semibold uppercase tracking-wide inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>{lang === 'hi' ? 'तुलना देखें' : 'Compare'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-up Compare Sheet */}
      {isOpen && items.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'hi' ? 'शिल्प तुलना' : 'Craft comparison'}
          className="fixed inset-0 z-50 bg-[#1F1B18]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full sm:max-w-4xl max-h-[88vh] bg-[#FAF7F1] border border-[#DDD2C0] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1E2852] text-[#FAF7F1] px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#E09F24]" aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold">
                  {lang === 'hi'
                    ? `शिल्प तुलना (${items.length}/3)`
                    : `Side-by-side Comparison (${items.length}/3)`}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clear}
                  className="min-h-[36px] px-2.5 text-xs text-[#FAF7F1]/80 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'सभी हटाएँ' : 'Clear all'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t.chatClose}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center hover:bg-[#161E3E] cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="overflow-auto p-5 bg-[#F6F1E7]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 min-w-0">
                {items.map((item) => {
                  const title = lang === 'hi' ? item.nameHi : item.name;
                  const districtLabel = getDistrictLabel(item.district, lang, DISTRICT_HINDI_MAP);
                  const splitReady = item.available >= 10;

                  return (
                    <div
                      key={item.id}
                      className="bg-[#FAF7F1] border border-[#DDD2C0] flex flex-col"
                    >
                      <div className="relative aspect-[4/3] bg-[#ECE4D6] border-b border-[#DDD2C0] overflow-hidden">
                        <img
                          src={getCraftPhotoFallback(item.category, item.district, item.imageUrl)}
                          alt={title}
                          width={400}
                          height={300}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${title}`}
                          className="absolute top-2 right-2 min-h-[32px] min-w-[32px] bg-[#FAF7F1]/90 border border-[#DDD2C0] text-[#1F1B18] hover:text-[#9E2F26] inline-flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="p-4 space-y-3 flex-1 flex flex-col">
                        <h3 className="font-display text-lg font-semibold text-[#1F1B18] leading-snug">
                          {title}
                        </h3>

                        <dl className="divide-y divide-[#ECE4D6] text-sm">
                          <div className="py-2 flex items-center justify-between gap-2">
                            <dt className="text-[#635A50]">
                              {lang === 'hi' ? 'कीमत / नग' : 'Price / piece'}
                            </dt>
                            <dd className="font-semibold text-[#1F1B18] tabular-nums">
                              {formatInr(item.priceInr)}
                            </dd>
                          </div>
                          <div className="py-2 flex items-center justify-between gap-2">
                            <dt className="text-[#635A50]">{t.filterDistrict}</dt>
                            <dd className="font-medium text-[#1F1B18] text-right">
                              {districtLabel}
                            </dd>
                          </div>
                          <div className="py-2 flex items-center justify-between gap-2">
                            <dt className="text-[#635A50]">
                              {lang === 'hi' ? 'GI स्थिति' : 'GI status'}
                            </dt>
                            <dd
                              className={`font-medium text-right ${
                                item.isGiLogo ? 'text-[#9A7434]' : 'text-[#1F1B18]'
                              }`}
                            >
                              {item.isGiLogo
                                ? t.giLogoLabel
                                : lang === 'hi'
                                  ? 'GI टैग सूचीबद्ध'
                                  : 'GI craft listed'}
                            </dd>
                          </div>
                          <div className="py-2 flex items-center justify-between gap-2">
                            <dt className="text-[#635A50]">
                              {lang === 'hi' ? 'तैयारी समय' : 'Lead days'}
                            </dt>
                            <dd className="font-medium text-[#1F1B18] tabular-nums">
                              {interpolate(t.readyInDays, { days: item.leadDays })}
                            </dd>
                          </div>
                          <div className="py-2 flex items-center justify-between gap-2">
                            <dt className="text-[#635A50]">
                              {lang === 'hi' ? 'क्षमता' : 'Capacity'}
                            </dt>
                            <dd className="font-medium text-[#1F1B18] tabular-nums">
                              {formatNumber(item.available)}
                            </dd>
                          </div>
                          <div className="py-2 flex items-center justify-between gap-2">
                            <dt className="text-[#635A50]">
                              {lang === 'hi' ? 'विभाजन' : 'Order split'}
                            </dt>
                            <dd className="text-xs font-medium text-[#1E2852]">
                              {splitReady
                                ? lang === 'hi'
                                  ? 'स्प्लिट-रेडी'
                                  : 'Split-ready'
                                : lang === 'hi'
                                  ? 'एकल कार्यशाला'
                                  : 'Single workshop'}
                            </dd>
                          </div>
                        </dl>

                        <div className="pt-2 mt-auto grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              navigate(`/products/${encodeURIComponent(item.id)}`);
                            }}
                            className="min-h-[42px] px-2 border border-[#1E2852] text-[#1E2852] hover:bg-[#ECE4D6] text-xs font-semibold cursor-pointer"
                          >
                            {lang === 'hi' ? 'विवरण' : 'Details'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              navigate(
                                `/order?category=${encodeURIComponent(item.category)}&product=${encodeURIComponent(item.id)}&quantity=50&mode=bulk`,
                              );
                            }}
                            className="min-h-[42px] px-2 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-xs font-semibold cursor-pointer"
                          >
                            {lang === 'hi' ? 'ऑर्डर' : 'Order'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
