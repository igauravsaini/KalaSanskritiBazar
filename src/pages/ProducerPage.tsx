import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  ImagePlus,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatInr, formatNumber } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { compressImageFile } from '../lib/imageUtils';
import {
  createLiveProduct,
  fetchProductsByBusinessForOwner,
  updateLiveProductCapacity,
} from '../lib/marketplaceProductService';
import {
  dataUrlToUploadBlob,
  formatWriteErrorMessage,
  uploadBusinessProductImage,
} from '../lib/productMediaService';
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
    authReady,
    firebaseUser,
    profile,
    userBusinesses,
    activeBusiness,
    activeBusinessId,
    setActiveBusinessId,
    hasProducerAccess,
    saveProfile,
  } = useAuth();
  const { refresh: refreshCatalog } = useCatalog();

  const [ownedProducts, setOwnedProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [title, setTitle] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [category, setCategory] = useState<CraftCategory>('brass');
  const [district, setDistrict] = useState<string>('Moradabad');
  const [priceInr, setPriceInr] = useState<string>('240');
  const [moq, setMoq] = useState<string>('1');
  const [leadDays, setLeadDays] = useState<string>('10');
  const [readyStock, setReadyStock] = useState<string>('50');
  const [monthlyCapacity, setMonthlyCapacity] = useState<string>('100');
  const [story, setStory] = useState('');
  const [publicImageUrl, setPublicImageUrl] = useState('');
  const [pendingBlob, setPendingBlob] = useState<{ blob: Blob; mimeType: 'image/jpeg' | 'image/png' } | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [roleBusy, setRoleBusy] = useState(false);
  const [savingListing, setSavingListing] = useState(false);
  const [listeningField, setListeningField] = useState<'title' | 'story' | null>(null);
  const [createdProduct, setCreatedProduct] = useState<{ id: string; name: string; status: 'draft' | 'pending'; businessId: string } | null>(null);
  const [capacityDrafts, setCapacityDrafts] = useState<Record<string, { ready: string; monthly: string }>>({});
  const [capacityStatus, setCapacityStatus] = useState<Record<string, { tone: 'success' | 'error'; text: string }>>({});
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (activeBusiness?.district) {
      setDistrict(activeBusiness.district);
    }
    if (activeBusiness?.categories?.[0]) {
      setCategory(activeBusiness.categories[0]);
    }
  }, [activeBusiness?.businessId, activeBusiness?.district, activeBusiness?.categories]);

  const loadOwnedProducts = useCallback(async () => {
    if (!firebaseUser || !activeBusiness) {
      setOwnedProducts([]);
      return;
    }
    setLoadingProducts(true);
    try {
      const list = await fetchProductsByBusinessForOwner(activeBusiness.businessId, activeBusiness.ownerUid);
      setOwnedProducts(list);
    } finally {
      setLoadingProducts(false);
    }
  }, [firebaseUser, activeBusiness]);

  useEffect(() => {
    if (authReady && firebaseUser && activeBusiness) {
      void loadOwnedProducts();
    }
  }, [authReady, firebaseUser, activeBusiness, loadOwnedProducts]);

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
      const prepared = await dataUrlToUploadBlob(compressed.previewDataUrl);
      setPhotoPreview(compressed.previewDataUrl);
      setPendingBlob(prepared);
    } catch (err) {
      setPhotoError(formatWriteErrorMessage(err, lang));
    }
  };

  const handleEnableProducer = async () => {
    if (!firebaseUser) return;
    setRoleBusy(true);
    setFormError(null);
    try {
      const currentCaps = profile?.capabilities ?? ['consumer'];
      const nextCaps = currentCaps.includes('artisan') ? currentCaps : [...currentCaps, 'artisan' as const];
      await saveProfile({
        displayName: profile?.displayName || firebaseUser.displayName || 'Craft Producer',
        role: 'artisan',
        capabilities: nextCaps,
        preferredLang: lang,
        phone: profile?.phone,
        district: profile?.district,
      });
    } catch (err) {
      setFormError(formatWriteErrorMessage(err, lang));
    } finally {
      setRoleBusy(false);
    }
  };

  const handleCreateListing = async (event: FormEvent, listingStatus: 'draft' | 'pending') => {
    event.preventDefault();
    if (!firebaseUser || !activeBusiness) return;
    const cleanTitle = (title.trim() || titleHi.trim()).slice(0, 140);
    if (cleanTitle.length < 2) {
      setFormError(lang === 'hi' ? 'कृपया उत्पाद का नाम दर्ज करें।' : 'Please enter a product name.');
      return;
    }

    setSavingListing(true);
    setFormError(null);
    setPhotoError(null);
    setCreatedProduct(null);

    let resolvedImageUrl = publicImageUrl.trim().startsWith('https://')
      ? publicImageUrl.trim().slice(0, 300)
      : '';

    if (pendingBlob) {
      try {
        resolvedImageUrl = await uploadBusinessProductImage({
          businessId: activeBusiness.businessId,
          file: pendingBlob.blob,
          mimeType: pendingBlob.mimeType,
          lang,
        });
      } catch (uploadErr) {
        setPhotoError(formatWriteErrorMessage(uploadErr, lang));
        setSavingListing(false);
        return;
      }
    }

    try {
      const cleanTitleHi = (titleHi.trim() || cleanTitle).slice(0, 180);
      const cleanStory =
        story.trim().length >= 10
          ? story.trim()
          : `Handcrafted ${cleanTitle} from ${activeBusiness.displayName}, ${district}, Uttar Pradesh.`;

      const productId = await createLiveProduct({
        ownerUid: firebaseUser.uid,
        businessId: activeBusiness.businessId,
        supplierRole: activeBusiness.supplierRole,
        name: cleanTitle,
        nameHi: cleanTitleHi,
        category,
        productTypes: ['regional'],
        district,
        state: activeBusiness.state || 'Uttar Pradesh',
        priceInr: Math.max(1, Math.round(Number(priceInr) || 100)),
        minimumOrderQuantity: Math.max(1, Math.round(Number(moq) || 1)),
        readyStock: Math.max(0, Math.min(100_000, Math.round(Number(readyStock) || 0))),
        monthlyProductionCapacity: Math.max(0, Math.min(100_000, Math.round(Number(monthlyCapacity) || 0))),
        leadDays: Math.max(1, Math.min(365, Math.round(Number(leadDays) || 10))),
        imageUrl: resolvedImageUrl,
        story: cleanStory,
        storyHi: cleanStory,
        listingStatus,
      });

      setCreatedProduct({
        id: productId,
        name: lang === 'hi' ? cleanTitleHi : cleanTitle,
        status: listingStatus,
        businessId: activeBusiness.businessId,
      });
      setTitle('');
      setTitleHi('');
      setStory('');
      setPublicImageUrl('');
      setPhotoPreview('');
      setPendingBlob(null);
      await loadOwnedProducts();
      await refreshCatalog();
    } catch (err) {
      setFormError(formatWriteErrorMessage(err, lang));
    } finally {
      setSavingListing(false);
    }
  };

  const handleCapacitySave = async (prod: Product) => {
    const draft = capacityDrafts[prod.id];
    const nextReady = Number(draft?.ready ?? prod.readyStock ?? prod.available);
    const nextMonthly = Number(draft?.monthly ?? prod.monthlyProductionCapacity ?? 0);
    if (!Number.isFinite(nextReady) || nextReady < 0 || !Number.isFinite(nextMonthly) || nextMonthly < 0) return;
    setBusyProductId(prod.id);
    setCapacityStatus((prev) => {
      const copy = { ...prev };
      delete copy[prod.id];
      return copy;
    });
    try {
      const atp = await updateLiveProductCapacity(prod.id, {
        readyStock: nextReady,
        monthlyProductionCapacity: nextMonthly,
        leadDays: prod.leadDays,
      });
      setCapacityStatus((prev) => ({
        ...prev,
        [prod.id]: {
          tone: 'success',
          text: lang === 'hi' ? `अपडेट हुआ (ATP: ${atp})` : `Saved (ATP: ${atp})`,
        },
      }));
      await loadOwnedProducts();
    } catch (err) {
      setCapacityStatus((prev) => ({
        ...prev,
        [prod.id]: {
          tone: 'error',
          text: formatWriteErrorMessage(err, lang),
        },
      }));
    } finally {
      setBusyProductId(null);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 animate-pulse" aria-busy="true">
        <div className="h-10 w-64 bg-[#ECE4D6] mb-4" />
        <div className="h-48 bg-[#FAF7F1] border border-[#DDD2C0]" />
      </div>
    );
  }

  // Strict Gate 1: Unauthenticated visitors cannot see upload forms
  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 pt-10">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#9E4B32]">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? 'केवल निर्माता प्रवेश' : 'Producer Access Only'}</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'उत्पाद अपलोड स्टूडियो' : 'Producer Upload Studio'}
          </h1>
          <p className="text-sm text-[#635A50] leading-relaxed">
            {lang === 'hi'
              ? 'यह फ़ॉर्म केवल पंजीकृत व्यवसाय स्वामियों और उत्पादकों के लिए है। कृपया पहले निर्माता खाते से साइन इन करें।'
              : 'Product uploading is strictly limited to signed-in producers with an owned UP business profile. Sign in with your producer account to continue.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/login/producer"
              className="min-h-[48px] px-6 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-semibold inline-flex items-center gap-2 rounded-sm"
            >
              <span>{lang === 'hi' ? 'निर्माता लॉगिन' : 'Producer Login'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/products"
              className="min-h-[48px] px-5 border border-[#DDD2C0] hover:border-[#1E2852] text-[#1F1B18] text-sm font-medium inline-flex items-center rounded-sm"
            >
              {lang === 'hi' ? 'UP शिल्प देखें' : 'Browse UP Crafts'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Strict Gate 2: Signed-in buyer without producer capability
  if (!hasProducerAccess) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 pt-10">
        <div className="bg-[#FAF7F1] border border-[#9A7434] p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#9A7434]">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? 'केवल खरीदार खाता' : 'Buyer Account · Upload Restricted'}</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'व्यवसाय प्रोफ़ाइल आवश्यक है' : 'Producer Capability Required'}
          </h1>
          <p className="text-sm text-[#635A50] leading-relaxed">
            {lang === 'hi'
              ? 'आपका खाता अभी केवल खरीदार मोड में है। उत्पाद जोड़ने के लिए उत्पादक मोड सक्षम करें और अपना व्यवसाय प्रोफ़ाइल पंजीकृत करें।'
              : 'Your account is set up for buying only. To upload crafts, enable producer capability and register your business profile.'}
          </p>
          {formError && <StatusText tone="error" label={formError} />}
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              disabled={roleBusy}
              onClick={() => void handleEnableProducer()}
              className="min-h-[48px] px-6 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-semibold inline-flex items-center gap-2 rounded-sm cursor-pointer disabled:opacity-60"
            >
              {roleBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{lang === 'hi' ? 'उत्पादक मोड सक्षम करें' : 'Enable Producer Mode'}</span>
            </button>
            <Link
              to="/business/register"
              className="min-h-[48px] px-5 border border-[#9E4B32] text-[#9E4B32] text-sm font-semibold inline-flex items-center rounded-sm"
            >
              {lang === 'hi' ? 'व्यवसाय प्रोफ़ाइल बनाएँ' : 'Register Business Profile'}
            </Link>
            <Link
              to="/buyer/dashboard"
              className="min-h-[48px] px-5 border border-[#DDD2C0] text-[#1F1B18] text-sm font-medium inline-flex items-center rounded-sm"
            >
              {lang === 'hi' ? 'खरीदार डैशबोर्ड' : 'Buyer Dashboard'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Strict Gate 3: Producer capability enabled, but zero owned business profiles
  if (!activeBusiness) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 pt-10">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#9E4B32]">
            <Building2 className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? 'व्यवसाय पंजीकरण आवश्यक' : 'Business Profile Required'}</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'पहले व्यवसाय प्रोफ़ाइल बनाएँ' : 'Register a Business Profile First'}
          </h1>
          <p className="text-sm text-[#635A50] leading-relaxed">
            {lang === 'hi'
              ? 'हर उत्पाद आपके अपने व्यवसाय प्रोफ़ाइल (businessId) और स्वामी खाते से जुड़ता है। उत्पाद अपलोड शुरू करने से पहले पंजीकरण पूरा करें।'
              : 'Every uploaded product is strictly linked to an owned business profile (businessId and ownerUid). Complete business registration before uploading crafts.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/business/register"
              className="min-h-[48px] px-6 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-semibold inline-flex items-center gap-2 rounded-sm"
            >
              <span>{lang === 'hi' ? 'व्यवसाय प्रोफ़ाइल बनाएँ' : 'Register Business Profile'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/login"
              className="min-h-[48px] px-5 border border-[#DDD2C0] text-[#1F1B18] text-sm font-medium inline-flex items-center rounded-sm"
            >
              {lang === 'hi' ? 'मेरा प्रोफ़ाइल' : 'My Profile'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
        <Link to="/" className="hover:text-[#1E2852] transition-colors">
          {t.breadcrumbHome}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <Link to="/seller/dashboard" className="hover:text-[#1E2852] transition-colors">
          {lang === 'hi' ? 'विक्रेता डैशबोर्ड' : 'Seller Dashboard'}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="text-[#1F1B18] font-medium">{t.navProducer}</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#DDD2C0] pb-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#9E4B32] mb-1">
            {lang === 'hi' ? 'स्वामी कार्यशाला स्टूडियो' : 'Verified Owner Workshop Studio'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18]">
            {lang === 'hi'
              ? 'बोलकर और फ़ोटो से उत्पाद जोड़ें'
              : 'Voice & Photo Craft Upload'}
          </h1>
          <p className="mt-1 text-[15px] text-[#635A50] max-w-2xl">
            {lang === 'hi'
              ? `उत्पाद सीधे आपके व्यवसाय "${activeBusiness.displayName}" में Firestore ड्राफ्ट या समीक्षा-हेतु सूची के रूप में सहेजे जाएँगे।`
              : `Saved listings bind directly to "${activeBusiness.displayName}" in Firestore as draft or pending review (never self-approved to active).`}
          </p>
        </div>

        <div className="w-full sm:w-80 space-y-1">
          <label htmlFor="producer-business-picker" className="block text-xs uppercase tracking-[0.08em] text-[#635A50]">
            {lang === 'hi' ? 'सक्रिय व्यवसाय प्रोफ़ाइल' : 'Active business profile'}
          </label>
          <select
            id="producer-business-picker"
            value={activeBusinessId ?? activeBusiness.businessId}
            onChange={(e) => setActiveBusinessId(e.target.value)}
            className="w-full min-h-[46px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-sm text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
          >
            {userBusinesses.map((biz) => (
              <option key={biz.businessId} value={biz.businessId}>
                {biz.displayName} ({getDistrictLabel(biz.district, lang, DISTRICT_HINDI_MAP)})
              </option>
            ))}
          </select>
          <Link
            to={`/business/${activeBusiness.businessId}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#1E2852] hover:underline"
          >
            <span>{lang === 'hi' ? 'स्टोरफ्रंट देखें' : 'View storefront'}</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {createdProduct && (
        <div className="bg-[#EEF4EF] border border-[#2A6345] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-[#2A6345] font-medium">
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'hi'
                ? `"${createdProduct.name}" ${createdProduct.status === 'pending' ? 'समीक्षा के लिए' : 'ड्राफ्ट के रूप में'} सहेज दिया गया।`
                : `"${createdProduct.name}" saved to your business profile as ${createdProduct.status}.`}
            </span>
          </div>
          <div className="flex flex-wrap gap-3 text-sm font-medium">
            <Link
              to={`/business/${createdProduct.businessId}`}
              className="text-[#1E2852] border-b border-[#9A7434]"
            >
              {lang === 'hi' ? 'व्यवसाय प्रोफ़ाइल देखें' : 'View on business profile'}
            </Link>
            <Link
              to="/seller/products"
              className="text-[#1E2852] border-b border-[#1E2852]"
            >
              {lang === 'hi' ? 'विक्रेता डैशबोर्ड' : 'Manage in Seller Dashboard'}
            </Link>
          </div>
        </div>
      )}

      {formError && <StatusText tone="error" label={formError} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={(e) => void handleCreateListing(e, 'pending')}
          className="lg:col-span-7 bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center gap-2 border-b border-[#ECE4D6] pb-3">
            <Sparkles className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'नया उत्पाद जोड़ें' : 'Add Product to Business Profile'}
            </h2>
          </div>

          {/* Photo Capture / Upload */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#1F1B18]">
              {lang === 'hi' ? '1. उत्पाद फ़ोटो (JPEG/PNG ≤ 5 MB)' : '1. Product Photo (JPEG/PNG ≤ 5 MB)'}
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
              <div className="space-y-2 flex-1 min-w-0">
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
                  {pendingBlob && (
                    <button
                      type="button"
                      onClick={() => {
                        setPendingBlob(null);
                        setPhotoPreview('');
                        setPhotoError(null);
                      }}
                      className="min-h-[44px] px-3 text-xs font-medium text-[#9E2F26] underline cursor-pointer"
                    >
                      {lang === 'hi' ? 'हटाएँ' : 'Remove'}
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={publicImageUrl}
                  onChange={(e) => setPublicImageUrl(e.target.value)}
                  placeholder={lang === 'hi' ? 'या सार्वजनिक https:// इमेज URL पेस्ट करें' : 'Or paste a public https:// image URL (fallback)'}
                  className="w-full min-h-[40px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-xs text-[#1F1B18]"
                />
              </div>
            </div>
            {photoError && (
              <div className="bg-[#FDF2F2] border border-[#9E2F26]/40 p-3 text-xs text-[#9E2F26] space-y-1">
                <p className="font-medium">{photoError}</p>
              </div>
            )}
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
                      ? lang === 'hi' ? 'सुन रहे हैं...' : 'Listening...'
                      : lang === 'hi' ? 'बोलकर भरें' : 'Speak name'}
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
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] text-[#1F1B18]"
              />
              <input
                type="text"
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                placeholder={lang === 'hi' ? 'हिंदी नाम (जैसे: नक्काशीदार पीतल दीया)' : 'Hindi name (optional)'}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] text-[#1F1B18]"
              />
            </div>
          </div>

          {/* Category & UP-only 42 Districts */}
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
                {t.filterDistrict} (UP)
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

          {/* Price, MOQ, Lead Days, Ready Stock, Monthly Cap */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label htmlFor="prod-price" className="block text-xs font-semibold text-[#1F1B18] mb-1">
                {lang === 'hi' ? 'कीमत ₹' : 'Price ₹'}
              </label>
              <input
                id="prod-price"
                type="number"
                min={1}
                required
                value={priceInr}
                onChange={(e) => setPriceInr(e.target.value)}
                className="w-full min-h-[46px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-moq" className="block text-xs font-semibold text-[#1F1B18] mb-1">
                MOQ
              </label>
              <input
                id="prod-moq"
                type="number"
                min={1}
                required
                value={moq}
                onChange={(e) => setMoq(e.target.value)}
                className="w-full min-h-[46px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-lead" className="block text-xs font-semibold text-[#1F1B18] mb-1">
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
                className="w-full min-h-[46px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-qty" className="block text-xs font-semibold text-[#1F1B18] mb-1">
                {lang === 'hi' ? 'तैयार स्टॉक' : 'Ready'}
              </label>
              <input
                id="prod-qty"
                type="number"
                min={0}
                max={100000}
                required
                value={readyStock}
                onChange={(e) => setReadyStock(e.target.value)}
                className="w-full min-h-[46px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="prod-monthly" className="block text-xs font-semibold text-[#1F1B18] mb-1">
                {lang === 'hi' ? 'मासिक क्षमता' : 'Monthly'}
              </label>
              <input
                id="prod-monthly"
                type="number"
                min={0}
                max={100000}
                required
                value={monthlyCapacity}
                onChange={(e) => setMonthlyCapacity(e.target.value)}
                className="w-full min-h-[46px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] tabular-nums"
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
                      ? lang === 'hi' ? 'सुन रहे हैं...' : 'Listening...'
                      : lang === 'hi' ? 'बोलकर लिखें' : 'Speak story'}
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
              className="w-full px-3 py-2.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[15px] text-[#1F1B18]"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={savingListing}
              className="flex-1 min-h-[50px] px-5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
            >
              {savingListing ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Upload className="w-4 h-4" aria-hidden="true" />}
              <span>{lang === 'hi' ? 'समीक्षा के लिए भेजें' : 'Submit for Review'}</span>
            </button>
            <button
              type="button"
              disabled={savingListing}
              onClick={(e) => void handleCreateListing(e, 'draft')}
              className="min-h-[50px] px-5 rounded-sm border border-[#1E2852] text-[#1E2852] hover:bg-[#ECE4D6] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'hi' ? 'ड्राफ्ट सहेजें' : 'Save Draft'}</span>
            </button>
          </div>

          <p className="text-xs text-[#635A50]">
            {lang === 'hi'
              ? 'सुरक्षा नियम: नई सूचियाँ ड्राफ्ट या समीक्षा-लंबित स्थिति में सहेजी जाती हैं; कोई भी उत्पाद स्वतः सक्रिय नहीं होता।'
              : 'Security rule: New listings are saved strictly as draft or pending review and never self-approved to active.'}
          </p>
        </form>

        {/* Right: Owned Business Products Capacity Updater */}
        <div className="lg:col-span-5 bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-6 space-y-4">
          <div className="border-b border-[#ECE4D6] pb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'व्यवसाय की सूचियाँ और क्षमता' : 'Business Listings & Capacity'}
            </h2>
            <span className="text-xs text-[#635A50] tabular-nums">{ownedProducts.length}</span>
          </div>

          {loadingProducts ? (
            <p className="text-sm text-[#635A50]">{lang === 'hi' ? 'लोड हो रहा है…' : 'Loading…'}</p>
          ) : ownedProducts.length === 0 ? (
            <p className="text-sm text-[#635A50]">
              {lang === 'hi'
                ? 'इस व्यवसाय प्रोफ़ाइल में अभी कोई Firestore उत्पाद सहेजा नहीं गया है।'
                : 'No Firestore products saved to this business profile yet.'}
            </p>
          ) : (
            <div className="divide-y divide-[#ECE4D6]">
              {ownedProducts.map((item) => {
                const draft = capacityDrafts[item.id] ?? {
                  ready: String(item.readyStock ?? item.available),
                  monthly: String(item.monthlyProductionCapacity ?? 0),
                };
                const status = capacityStatus[item.id];
                return (
                  <div key={item.id} className="py-3.5 first:pt-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wide font-semibold text-[#9E4B32]">
                          {item.listingStatus}
                        </p>
                        <p className="font-display text-lg font-semibold text-[#1F1B18] leading-snug truncate">
                          {lang === 'hi' ? item.nameHi : item.name}
                        </p>
                        <p className="text-xs text-[#635A50] tabular-nums">
                          {formatInr(item.priceInr)} · ATP: {formatNumber(item.availableToPromise ?? item.available)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        aria-label={`Ready stock for ${item.name}`}
                        value={draft.ready}
                        onChange={(e) =>
                          setCapacityDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, ready: e.target.value },
                          }))
                        }
                        className="w-20 min-h-[40px] px-2 rounded-sm border border-[#DDD2C0] bg-[#F6F1E7] text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        aria-label={`Monthly capacity for ${item.name}`}
                        value={draft.monthly}
                        onChange={(e) =>
                          setCapacityDrafts((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, monthly: e.target.value },
                          }))
                        }
                        className="w-20 min-h-[40px] px-2 rounded-sm border border-[#DDD2C0] bg-[#F6F1E7] text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={busyProductId === item.id}
                        onClick={() => void handleCapacitySave(item)}
                        className="min-h-[40px] px-3 rounded-sm border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {busyProductId === item.id && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
                        <span>{lang === 'hi' ? 'अपडेट' : 'Update'}</span>
                      </button>
                      {status && (
                        <span className={`text-xs font-medium ${status.tone === 'error' ? 'text-[#9E2F26]' : 'text-[#2A6345]'}`}>
                          {status.text}
                        </span>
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
