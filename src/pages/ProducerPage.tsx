import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Save,
  Sparkles,
} from 'lucide-react';
import { getCraftPhotoFallback } from '../components/CraftMedia';
import { StatusText } from '../components/StatusText';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatInr, formatNumber } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { compressImageFile } from '../lib/imageUtils';
import { Link } from '../lib/router';
import type { CraftCategory, Product } from '../types/catalog';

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

export function ProducerPage() {
  const { lang, t } = useLanguage();
  const {
    producers,
    products,
    addProducerListing,
    updateProductCapacity,
  } = useCatalog();

  const [selectedProducerId, setSelectedProducerId] = useState<string>(
    () => producers[0]?.id ?? 'prod-moradabad-1',
  );
  const activeProducerId = producers.some((p) => p.id === selectedProducerId)
    ? selectedProducerId
    : producers[0]?.id ?? '';

  const [title, setTitle] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [category, setCategory] = useState<CraftCategory>('brass');
  const [district, setDistrict] = useState<string>('Moradabad');
  const [priceInr, setPriceInr] = useState<string>('240');
  const [leadDays, setLeadDays] = useState<string>('10');
  const [available, setAvailable] = useState<string>('120');
  const [story, setStory] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [listeningField, setListeningField] = useState<'title' | 'story' | null>(null);
  const [createdProduct, setCreatedProduct] = useState<Product | null>(null);
  const [capacityDrafts, setCapacityDrafts] = useState<Record<string, string>>({});
  const [capacityStatus, setCapacityStatus] = useState<Record<string, string>>({});
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const startVoiceInput = (field: 'title' | 'story') => {
    const Ctor =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecLike;
          webkitSpeechRecognition?: new () => SpeechRecLike;
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecLike })
        .webkitSpeechRecognition;
    if (!Ctor) return;

    if (listeningField === field && recognitionRef.current) {
      recognitionRef.current.stop();
      setListeningField(null);
      return;
    }

    recognitionRef.current?.stop();
    const rec = new Ctor();
    rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript?.trim();
      if (!spoken) return;
      if (field === 'title') {
        if (lang === 'hi') setTitleHi(spoken);
        else setTitle(spoken);
        if (!title.trim() && lang === 'hi') setTitle(spoken);
        if (!titleHi.trim() && lang === 'en') setTitleHi(spoken);
      } else {
        setStory((prev) => (prev ? `${prev} ${spoken}` : spoken));
      }
    };
    rec.onerror = () => setListeningField(null);
    rec.onend = () => setListeningField(null);
    recognitionRef.current = rec;
    setListeningField(field);
    rec.start();
  };

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoError(null);
    try {
      const compressed = await compressImageFile(file);
      setPhotoPreview(compressed.previewDataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleCreateListing = (event: FormEvent) => {
    event.preventDefault();
    const cleanTitle = (title.trim() || titleHi.trim()).slice(0, 120);
    if (cleanTitle.length < 2) return;
    const cleanTitleHi = (titleHi.trim() || cleanTitle).slice(0, 160);
    const cleanStory =
      story.trim().length >= 10
        ? story.trim()
        : `Handcrafted ${cleanTitle} from our ${district} workshop, listed with current available stock.`;

    const newProduct: Product = {
      id: `custom-${Date.now().toString(36)}`,
      producerId: activeProducerId || producers[0]?.id || 'prod-moradabad-1',
      name: cleanTitle,
      nameHi: cleanTitleHi,
      category,
      district,
      priceInr: Math.max(1, Math.round(Number(priceInr) || 100)),
      leadDays: Math.max(1, Math.min(365, Math.round(Number(leadDays) || 10))),
      available: Math.max(0, Math.min(100_000, Math.round(Number(available) || 50))),
      capacityUpdatedAt: new Date().toISOString(),
      imageUrl: photoPreview || getCraftPhotoFallback(category, district, ''),
      story: cleanStory,
      storyHi: cleanStory,
      isSampleData: true,
      createdBy: activeProducerId || 'producer-studio',
    };

    addProducerListing(newProduct);
    setCreatedProduct(newProduct);
    setTitle('');
    setTitleHi('');
    setStory('');
    setPhotoPreview('');
  };

  const workshopProducts = products.filter((p) => p.producerId === activeProducerId).slice(0, 12);

  const handleCapacitySave = async (prod: Product) => {
    const raw = capacityDrafts[prod.id];
    const nextQty = Number(raw);
    if (!Number.isFinite(nextQty) || nextQty < 0) return;
    setBusyProductId(prod.id);
    const savedWhere = await updateProductCapacity(prod.id, nextQty);
    setBusyProductId(null);
    setCapacityStatus((prev) => ({
      ...prev,
      [prod.id]:
        savedWhere === 'firestore'
          ? lang === 'hi'
            ? 'Firestore में अपडेट हुआ'
            : 'Updated in Firestore'
          : lang === 'hi'
            ? 'यहाँ अपडेट हुआ'
            : 'Updated locally',
    }));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
        <Link to="/" className="hover:text-[#1E2852] transition-colors">
          {t.breadcrumbHome}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="text-[#1F1B18] font-medium">{t.navProducer}</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#DDD2C0] pb-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#9E4B32] mb-1">
            {lang === 'hi' ? 'कारीगर कार्यशाला स्टूडियो' : 'Artisan Workshop Studio'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18]">
            {lang === 'hi'
              ? 'बोलकर और फ़ोटो से उत्पाद जोड़ें'
              : 'Voice & Photo Craft Listing'}
          </h1>
          <p className="mt-1 text-[15px] text-[#635A50] max-w-2xl">
            {lang === 'hi'
              ? 'कम टाइपिंग के लिए हिंदी या अंग्रेज़ी में बोलकर नाम और विवरण भरें, फ़ोटो जोड़ें और उपलब्ध मात्रा अपडेट करें।'
              : 'Speak product details in Hindi or English, snap a workshop photo, and keep your ready stock up to date.'}
          </p>
        </div>

        <div className="w-full sm:w-72">
          <label htmlFor="producer-picker" className="block text-xs uppercase tracking-[0.08em] text-[#635A50] mb-1">
            {lang === 'hi' ? 'कार्यशाला चुनें' : 'Active workshop'}
          </label>
          <select
            id="producer-picker"
            value={activeProducerId}
            onChange={(e) => setSelectedProducerId(e.target.value)}
            className="w-full min-h-[46px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-sm text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
          >
            {producers.map((p) => (
              <option key={p.id} value={p.id}>
                {lang === 'hi' ? p.nameHi : p.name} ({getDistrictLabel(p.district, lang, DISTRICT_HINDI_MAP)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {createdProduct && (
        <div className="bg-[#EEF4EF] border border-[#2A6345] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-[#2A6345] font-medium">
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'hi'
                ? `"${createdProduct.nameHi}" सूची में जुड़ गया है।`
                : `"${createdProduct.name}" is now live in the catalog.`}
            </span>
          </div>
          <Link
            to={`/products/${encodeURIComponent(createdProduct.id)}`}
            className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434]"
          >
            {lang === 'hi' ? 'उत्पाद देखें' : 'View listing'}
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Voice + Photo New Craft Form */}
        <form
          onSubmit={handleCreateListing}
          className="lg:col-span-7 bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center gap-2 border-b border-[#ECE4D6] pb-3">
            <Sparkles className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'नया शिल्प जोड़ें' : 'Add a New Craft Listing'}
            </h2>
          </div>

          {/* Photo Capture / Upload */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#1F1B18]">
              {lang === 'hi' ? '1. कार्यशाला फ़ोटो' : '1. Workshop Photo'}
            </span>
            <input
              ref={cameraRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              onChange={(e) => void handlePhotoChange(e)}
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handlePhotoChange(e)}
            />

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-[#F6F1E7] border border-dashed border-[#9A7434] p-4">
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Listing preview"
                  width={96}
                  height={72}
                  className="w-24 h-18 object-cover border border-[#DDD2C0] shrink-0"
                />
              ) : (
                <div className="w-24 h-18 bg-[#ECE4D6] border border-[#DDD2C0] flex items-center justify-center text-xs text-[#635A50] shrink-0">
                  {lang === 'hi' ? 'कोई फ़ोटो नहीं' : 'No photo'}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => cameraRef.current?.click()}
                  className="min-h-[44px] px-4 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'कैमरा' : 'Camera'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  className="min-h-[44px] px-4 rounded-sm border border-[#1E2852] text-[#1E2852] hover:bg-[#ECE4D6] text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'गैलरी' : 'Gallery'}</span>
                </button>
              </div>
            </div>
            {photoError && <StatusText tone="error" label={photoError} />}
          </div>

          {/* Product Title with Voice */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="prod-title" className="text-sm font-semibold text-[#1F1B18]">
                {lang === 'hi' ? '2. शिल्प का नाम' : '2. Product Name'}
              </label>
              {speechSupported && (
                <button
                  type="button"
                  onClick={() => startVoiceInput('title')}
                  className={`min-h-[36px] px-3 text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
                    listeningField === 'title'
                      ? 'bg-[#9E2F26] text-white border-[#9E2F26]'
                      : 'border-[#9A7434] text-[#1E2852] bg-[#F6F1E7]'
                  }`}
                >
                  {listeningField === 'title' ? (
                    <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {listeningField === 'title'
                      ? lang === 'hi'
                        ? 'सुन रहे हैं...'
                        : 'Listening...'
                      : lang === 'hi'
                        ? 'बोलकर भरें'
                        : 'Speak name'}
                  </span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                id="prod-title"
                type="text"
                required={!titleHi.trim()}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={lang === 'hi' ? 'अंग्रेज़ी नाम (वैकल्पिक)' : 'English name (e.g. Carved Brass Diya)'}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
              />
              <input
                type="text"
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                placeholder={lang === 'hi' ? 'हिंदी नाम (जैसे: नक्काशीदार पीतल दीया)' : 'Hindi name (optional)'}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
              />
            </div>
          </div>

          {/* Category & District */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-cat" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                {t.filterCategory}
              </label>
              <select
                id="prod-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as CraftCategory)}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] text-[#1F1B18]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prod-dist" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                {t.filterDistrict}
              </label>
              <select
                id="prod-dist"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] text-[#1F1B18]"
              >
                {ALL_DISTRICTS.map((dist) => (
                  <option key={dist} value={dist}>
                    {getDistrictLabel(dist, lang, DISTRICT_HINDI_MAP)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Price, Lead Days, Capacity */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="prod-price" className="block text-xs sm:text-sm font-semibold text-[#1F1B18] mb-1.5">
                {lang === 'hi' ? 'कीमत ₹' : 'Price ₹'}
              </label>
              <input
                id="prod-price"
                type="number"
                min={1}
                required
                value={priceInr}
                onChange={(e) => setPriceInr(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[16px] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-lead" className="block text-xs sm:text-sm font-semibold text-[#1F1B18] mb-1.5">
                {lang === 'hi' ? 'तैयारी दिन' : 'Lead days'}
              </label>
              <input
                id="prod-lead"
                type="number"
                min={1}
                max={365}
                required
                value={leadDays}
                onChange={(e) => setLeadDays(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[16px] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-qty" className="block text-xs sm:text-sm font-semibold text-[#1F1B18] mb-1.5">
                {lang === 'hi' ? 'उपलब्ध नग' : 'Ready pcs'}
              </label>
              <input
                id="prod-qty"
                type="number"
                min={0}
                max={100000}
                required
                value={available}
                onChange={(e) => setAvailable(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[16px] tabular-nums"
              />
            </div>
          </div>

          {/* Story with Voice */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="prod-story" className="text-sm font-semibold text-[#1F1B18]">
                {lang === 'hi' ? '3. शिल्प की कहानी' : '3. Craft Story'}
              </label>
              {speechSupported && (
                <button
                  type="button"
                  onClick={() => startVoiceInput('story')}
                  className={`min-h-[36px] px-3 text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
                    listeningField === 'story'
                      ? 'bg-[#9E2F26] text-white border-[#9E2F26]'
                      : 'border-[#9A7434] text-[#1E2852] bg-[#F6F1E7]'
                  }`}
                >
                  {listeningField === 'story' ? (
                    <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {listeningField === 'story'
                      ? lang === 'hi'
                        ? 'सुन रहे हैं...'
                        : 'Listening...'
                      : lang === 'hi'
                        ? 'बोलकर लिखें'
                        : 'Speak story'}
                  </span>
                </button>
              )}
            </div>
            <textarea
              id="prod-story"
              rows={3}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'जैसे: मुरादाबाद में हाथ से ढाला गया पारंपरिक पीतल दीया...'
                  : 'e.g. Hand-cast in our Moradabad workshop using recycled brass...'
              }
              className="w-full px-3 py-2.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[52px] px-6 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm uppercase tracking-wider font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? 'सूची में प्रकाशित करें' : 'Publish Craft Listing'}</span>
          </button>

          <p className="text-xs text-[#635A50]">
            {t.detailVerificationNote}
          </p>
        </form>

        {/* Right: Quick Capacity Updater */}
        <div className="lg:col-span-5 bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#1F1B18] border-b border-[#ECE4D6] pb-3">
            {lang === 'hi' ? 'उपलब्ध स्टॉक अपडेट करें' : 'Update Ready Capacity'}
          </h2>

          {workshopProducts.length === 0 ? (
            <p className="text-sm text-[#635A50]">
              {lang === 'hi'
                ? 'इस कार्यशाला में अभी कोई शिल्प सूचीबद्ध नहीं है।'
                : 'No listings found for this workshop yet.'}
            </p>
          ) : (
            <div className="divide-y divide-[#ECE4D6]">
              {workshopProducts.map((item) => {
                const draftVal = capacityDrafts[item.id] ?? String(item.available);
                const statusMsg = capacityStatus[item.id];
                return (
                  <div key={item.id} className="py-3.5 first:pt-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-lg font-semibold text-[#1F1B18] leading-snug">
                          {lang === 'hi' ? item.nameHi : item.name}
                        </p>
                        <p className="text-xs text-[#635A50] tabular-nums">
                          {formatInr(item.priceInr)} · {lang === 'hi' ? 'वर्तमान:' : 'Now:'}{' '}
                          {formatNumber(item.available)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        aria-label={`Capacity for ${item.name}`}
                        value={draftVal}
                        onChange={(e) =>
                          setCapacityDrafts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        className="w-28 min-h-[42px] px-3 rounded-sm border border-[#DDD2C0] bg-[#F6F1E7] text-sm tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={busyProductId === item.id}
                        onClick={() => void handleCapacitySave(item)}
                        className="min-h-[42px] px-4 rounded-sm border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {busyProductId === item.id && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        )}
                        <span>{lang === 'hi' ? 'सेव करें' : 'Update'}</span>
                      </button>
                      {statusMsg && (
                        <span className="text-xs text-[#2A6345] font-medium">{statusMsg}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
