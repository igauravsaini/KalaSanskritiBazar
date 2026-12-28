import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ArrowRight, Camera, ExternalLink, ImagePlus, Search, Sparkles, X } from 'lucide-react';
import { getCraftPhotoFallback } from './CraftMedia';
import { StatusText } from './StatusText';
import { useLanguage } from '../context/LanguageContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatInr } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { compressImageFile, type CompressedImagePayload } from '../lib/imageUtils';
import { useRouter } from '../lib/router';
import type { ImageSearchResponse } from '../types/assistant';
import type { CraftCategory } from '../types/catalog';

interface ImageSearchModalProps {
  open: boolean;
  onClose: () => void;
}

type VisualFilterKey = 'all' | 'clothing' | 'metal' | 'pottery_wood';

const CLOTHING_CATS = new Set<CraftCategory>(['textile']);
const METAL_CATS = new Set<CraftCategory>(['brass', 'metal']);
const POTTERY_WOOD_CATS = new Set<CraftCategory>(['pottery', 'wood', 'stone', 'glass', 'craft']);

const IMG_LOAD_EN = [
  'Studying the photo details...',
  'Checking UP GI craft traditions...',
  'Matching similar workshops...',
];
const IMG_LOAD_HI = [
  'फ़ोटो के विवरण देखे जा रहे हैं...',
  'यूपी GI शिल्प परंपराओं से मिलान...',
  'मिलती-जुलती कार्यशालाएँ खोजी जा रही हैं...',
];

function matchesVisualFilter(category: CraftCategory, filter: VisualFilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'clothing') return CLOTHING_CATS.has(category);
  if (filter === 'metal') return METAL_CATS.has(category);
  return POTTERY_WOOD_CATS.has(category);
}

export function ImageSearchModal({ open, onClose }: ImageSearchModalProps) {
  const { lang, t } = useLanguage();
  const { navigate } = useRouter();
  const [image, setImage] = useState<CompressedImagePayload | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadStepIdx, setLoadStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImageSearchResponse | null>(null);
  const [filterKey, setFilterKey] = useState<VisualFilterKey>('all');
  const abortRef = useRef<AbortController | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!busy) {
      setLoadStepIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLoadStepIdx((prev) => (prev + 1) % 3);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [busy]);

  const filteredMatches = useMemo(() => {
    if (!result?.matches) return [];
    return result.matches.filter((m) => matchesVisualFilter(m.category, filterKey));
  }, [result, filterKey]);

  if (!open) return null;

  const runSearch = async (payload: CompressedImagePayload, optionalNote: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 22000);

    setBusy(true);
    setError(null);
    setResult(null);
    setFilterKey('all');
    try {
      const response = await fetch('/api/search-by-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: payload.base64Data,
          mimeType: payload.mimeType,
          lang,
          query: optionalNote.trim() || undefined,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as Partial<ImageSearchResponse>;
      if (!response.ok || !data.identifiedItem) {
        setError(
          data.error ||
            (lang === 'hi'
              ? 'इस फ़ोटो की खोज नहीं हो सकी। कृपया दूसरी स्पष्ट फ़ोटो चुनें।'
              : 'Could not search with this photo. Please try another clear image.'),
        );
        return;
      }
      setResult(data as ImageSearchResponse);
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      setError(
        isAbort
          ? lang === 'hi'
            ? 'खोज में अधिक समय लग गया। कृपया दोबारा प्रयास करें या Google पर खोजें।'
            : 'Image search took too long. Please retry or use Search on Google below.'
          : lang === 'hi'
            ? 'नेटवर्क समस्या आई। कृपया फिर से प्रयास करें।'
            : 'Network error while searching. Please try again.',
      );
    } finally {
      window.clearTimeout(timeoutId);
      setBusy(false);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    setResult(null);
    try {
      const compressed = await compressImageFile(file);
      setImage(compressed);
      await runSearch(compressed, note);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read image.');
    }
  };

  const handleReset = () => {
    setImage(null);
    setNote('');
    setResult(null);
    setError(null);
    setFilterKey('all');
  };

  const loadPhrases = lang === 'hi' ? IMG_LOAD_HI : IMG_LOAD_EN;

  const filterChips: { key: VisualFilterKey; label: string }[] = [
    { key: 'all', label: lang === 'hi' ? 'सभी मिलान' : 'All Matches' },
    { key: 'clothing', label: lang === 'hi' ? 'वस्त्र' : 'Clothing' },
    { key: 'metal', label: lang === 'hi' ? 'धातु शिल्प' : 'Metal Craft' },
    { key: 'pottery_wood', label: lang === 'hi' ? 'मिट्टी व लकड़ी' : 'Pottery & Wood' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1F1B18]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-search-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] bg-[#FAF7F1] border border-[#DDD2C0] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Heritage Indigo Header */}
        <div className="bg-[#1E2852] text-[#FAF7F1] px-5 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Camera className="w-4 h-4 text-[#E09F24] shrink-0" aria-hidden="true" />
            <h2 id="image-search-title" className="font-display text-xl font-semibold truncate">
              {lang === 'hi' ? 'फ़ोटो से खोजें' : 'Visual Craft Search'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.chatClose}
            className="min-h-[40px] min-w-[40px] rounded-sm inline-flex items-center justify-center hover:bg-[#161E3E] text-[#FAF7F1] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F6F1E7]">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />

          {!image && (
            <div className="bg-[#FAF7F1] border border-dashed border-[#9A7434] p-7 text-center space-y-4">
              <p className="font-display text-2xl font-semibold text-[#1F1B18]">
                {lang === 'hi'
                  ? 'वस्त्र, धातु शिल्प या मिट्टी की फ़ोटो चुनें'
                  : 'Upload clothing, metal craft, or pottery/wood'}
              </p>
              <p className="text-[15px] text-[#635A50] max-w-md mx-auto leading-relaxed">
                {lang === 'hi'
                  ? 'हम फ़ोटो पहचानकर मिलती-जुलती यूपी GI वस्तुएँ खोजेंगे और तुरंत ऑर्डर विभाजन की सुविधा देंगे।'
                  : 'Identify the craft tradition, filter matching UP GI pieces, and jump straight into bulk order splitting.'}
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[48px] px-5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'कैमरे से फ़ोटो लें' : 'Take Photo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[48px] px-5 rounded-sm border border-[#1E2852] text-[#1E2852] hover:bg-[#ECE4D6] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'गैलरी से चुनें' : 'Choose Image'}</span>
                </button>
              </div>
            </div>
          )}

          {image && (
            <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-3">
              <div className="flex items-start gap-3">
                <img
                  src={image.previewDataUrl}
                  alt={lang === 'hi' ? 'चुनी गई फ़ोटो' : 'Selected image'}
                  width={80}
                  height={80}
                  className="w-20 h-20 object-cover border border-[#DDD2C0] shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <label htmlFor="img-search-note" className="sr-only">
                    {lang === 'hi' ? 'वैकल्पिक नोट' : 'Optional note'}
                  </label>
                  <input
                    id="img-search-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      lang === 'hi'
                        ? 'जैसे: इसका जिला या कीमत बताएँ...'
                        : 'Optional: ask district, craft, or use...'
                    }
                    className="w-full min-h-[44px] px-3 rounded-sm border border-[#DDD2C0] bg-[#F6F1E7] text-[15px] text-[#1F1B18] placeholder:text-[#635A50] focus:outline-2 focus:outline-[#1E2852]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runSearch(image, note)}
                      className="min-h-[40px] px-3.5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] disabled:opacity-50 text-[#FAF7F1] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'hi' ? 'फिर खोजें' : 'Search again'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleReset}
                      className="min-h-[40px] px-3.5 rounded-sm border border-[#DDD2C0] text-[#1F1B18] text-xs font-medium cursor-pointer"
                    >
                      {lang === 'hi' ? 'दूसरी फ़ोटो चुनें' : 'Change photo'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Calm AI Search Load Screen */}
          {busy && (
            <div
              aria-live="polite"
              className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 space-y-3 text-center"
            >
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#1E2852]">
                <Sparkles className="w-4 h-4 text-[#9A7434] animate-pulse" aria-hidden="true" />
                <span>{loadPhrases[loadStepIdx]}</span>
              </div>
              <div className="h-[3px] w-full bg-[#ECE4D6] overflow-hidden">
                <div className="h-full w-full ai-shimmer-bar" />
              </div>
            </div>
          )}

          {error && (
            <div className="bg-[#FAF0EE] border border-[#9E2F26] p-4 space-y-2">
              <StatusText tone="error" label={error} />
              <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    navigate('/products');
                    onClose();
                  }}
                  className="text-[#1E2852] font-medium border-b border-[#9A7434] cursor-pointer"
                >
                  {lang === 'hi' ? 'सभी GI शिल्प देखें' : 'Browse full GI catalog'}
                </button>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(
                    `${note.trim() || 'Indian GI handicraft'} Uttar Pradesh`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1E2852] hover:underline"
                >
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'Google पर खोजें' : 'Search on Google'}</span>
                </a>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#9E4B32]">
                      {lang === 'hi' ? 'पहचाना गया शिल्प' : 'Identified Craft'}
                    </p>
                    <h3 className="font-display text-2xl font-semibold text-[#1F1B18]">
                      {result.identifiedItem}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const topMatch = filteredMatches[0] || result.matches[0];
                      const cat = topMatch?.category || result.detectedCategory || 'brass';
                      const qParam = topMatch ? `&product=${encodeURIComponent(topMatch.id)}` : '';
                      navigate(
                        `/order?category=${encodeURIComponent(cat)}${qParam}&quantity=50&mode=bulk`,
                      );
                      onClose();
                    }}
                    className="min-h-[40px] px-4 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <span>
                      {lang === 'hi' ? 'ऑर्डर / थोक विभाजन' : 'Order Now / Split Bulk Order'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                <p className="text-sm text-[#635A50] leading-relaxed">{result.summary}</p>
              </div>

              {result.matches.length > 0 && (
                <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-lg font-semibold text-[#1F1B18]">
                      {lang === 'hi'
                        ? 'मिलते-जुलते शिल्प'
                        : 'Matching pieces in the catalog'}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        navigate(result.filterUrl);
                        onClose();
                      }}
                      className="text-xs font-medium text-[#1E2852] border-b border-[#9A7434] whitespace-nowrap cursor-pointer"
                    >
                      {t.sectionViewAll}
                    </button>
                  </div>

                  {/* Category filter chips */}
                  <div className="flex flex-wrap gap-2 pb-1" role="group" aria-label="Filter visual matches">
                    {filterChips.map((chip) => {
                      const active = filterKey === chip.key;
                      const count = result.matches.filter((m) =>
                        matchesVisualFilter(m.category, chip.key),
                      ).length;
                      return (
                        <button
                          key={chip.key}
                          type="button"
                          onClick={() => setFilterKey(chip.key)}
                          aria-pressed={active}
                          className={`min-h-[36px] px-3 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#1E2852] text-[#FAF7F1] border-[#1E2852]'
                              : 'bg-[#F6F1E7] text-[#1F1B18] border-[#DDD2C0] hover:border-[#9A7434]'
                          }`}
                        >
                          {chip.label}{' '}
                          <span className={active ? 'text-[#FAF7F1]/75 tabular-nums' : 'text-[#635A50] tabular-nums'}>
                            ({count})
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {filteredMatches.length === 0 ? (
                    <p className="py-4 text-sm text-[#635A50] text-center">
                      {lang === 'hi'
                        ? 'इस श्रेणी में कोई मिलान नहीं है। "सभी मिलान" चुनें।'
                        : 'No matches in this filter. Select "All Matches" to view all found crafts.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-[#DDD2C0]/70">
                      {filteredMatches.map((prod) => (
                        <div
                          key={prod.id}
                          className="py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-3"
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="w-16 h-12 bg-[#ECE4D6] border border-[#DDD2C0] overflow-hidden shrink-0">
                              <img
                                src={getCraftPhotoFallback(prod.category, prod.district, prod.imageUrl)}
                                alt={lang === 'hi' ? prod.nameHi : prod.name}
                                width={64}
                                height={48}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-display text-base font-semibold text-[#1F1B18] truncate">
                                {lang === 'hi' ? prod.nameHi : prod.name}
                              </p>
                              <p className="text-xs text-[#635A50] truncate tabular-nums">
                                {getDistrictLabel(prod.district, lang, DISTRICT_HINDI_MAP)}
                                {prod.isGiLogo ? ` · ${t.giLogoLabel}` : ''} ·{' '}
                                <span className="font-semibold text-[#1F1B18]">
                                  {formatInr(prod.priceInr)}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 sm:ml-auto">
                            <button
                              type="button"
                              onClick={() => {
                                navigate(`/products/${encodeURIComponent(prod.id)}`);
                                onClose();
                              }}
                              className="min-h-[38px] px-3 border border-[#DDD2C0] text-[#1F1B18] hover:border-[#1E2852] text-xs font-medium cursor-pointer transition-colors"
                            >
                              {lang === 'hi' ? 'देखें' : 'View'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                navigate(
                                  `/order?category=${encodeURIComponent(prod.category)}&product=${encodeURIComponent(prod.id)}&quantity=50&mode=bulk`,
                                );
                                onClose();
                              }}
                              className="min-h-[38px] px-3 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                            >
                              {lang === 'hi' ? 'ऑर्डर / स्प्लिट' : 'Order / Split'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {result.sources.length > 0 ? (
                <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-2">
                  <h4 className="text-xs font-semibold text-[#1F1B18]">
                    {lang === 'hi' ? 'Google Search स्रोत' : 'Google Search sources'}
                  </h4>
                  <ul className="space-y-1">
                    {result.sources.map((src) => (
                      <li key={src.url}>
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-[#1E2852] hover:underline break-all"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{src.title || src.url}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#635A50]">
                  <span>
                    {result.groundingUnavailable
                      ? lang === 'hi'
                        ? 'AI विज़न से पहचान पूरी हुई (लाइव वेब ग्राउंडिंग अभी सीमित है)।'
                        : 'Identified with visual AI (live web grounding quota is currently limited).'
                      : lang === 'hi'
                        ? 'वेब पर और जानकारी खोजें:'
                        : 'Explore more results on Google:'}
                  </span>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(`${result.identifiedItem} India GI craft`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#1E2852] hover:underline whitespace-nowrap"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{lang === 'hi' ? 'Google पर खोजें' : 'Search on Google'}</span>
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
