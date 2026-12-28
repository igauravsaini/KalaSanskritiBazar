import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Loader2,
  MessageCircleQuestion,
  Package,
} from 'lucide-react';
import { CatalogStatusBanner } from '../components/CatalogStatusBanner';
import { openSahayakWithQuestion } from '../components/SahayakChat';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatInr, formatNumber, formatShortDate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { getFutureIsoDate, matchBulkOrder } from '../lib/orderMatcher';
import { saveOrderProposalToFirestore } from '../lib/orderService';
import { Link, useRouter } from '../lib/router';
import type { CraftCategory } from '../types/catalog';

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

export function OrderPage() {
  const { lang, t } = useLanguage();
  const { firebaseUser } = useAuth();
  const { producers, products, source, loading } = useCatalog();
  const { searchParams, navigate } = useRouter();

  const initialCategoryRaw = searchParams.get('category') || 'brass';
  const initialCategory: CraftCategory = CATEGORIES.includes(initialCategoryRaw as CraftCategory)
    ? (initialCategoryRaw as CraftCategory)
    : 'brass';
  const initialProductId = searchParams.get('product');
  const linkedProduct = initialProductId
    ? products.find((p) => p.id === initialProductId)
    : undefined;

  const [orderMode, setOrderMode] = useState<'retail' | 'bulk'>(() => {
    const modeParam = searchParams.get('mode');
    if (modeParam === 'retail') return 'retail';
    if (modeParam === 'bulk') return 'bulk';
    const q = Number(searchParams.get('quantity'));
    return Number.isFinite(q) && q >= 1 && q <= 10 ? 'retail' : 'bulk';
  });
  const [category, setCategory] = useState<CraftCategory>(
    linkedProduct?.category ?? initialCategory,
  );
  const [quantity, setQuantity] = useState<number>(() => {
    const q = Number(searchParams.get('quantity'));
    if (Number.isFinite(q) && q >= 1) return Math.min(100_000, Math.round(q));
    return searchParams.get('mode') === 'retail' ? 2 : 1000;
  });

  const handleModeSwitch = (nextMode: 'retail' | 'bulk') => {
    setOrderMode(nextMode);
    if (nextMode === 'retail') {
      setQuantity((q) => (q > 10 ? 2 : Math.max(1, q)));
    } else {
      setQuantity((q) => (q < 10 ? 100 : q));
    }
  };
  const [productQuery, setProductQuery] = useState<string>(
    () => searchParams.get('productQuery') || (linkedProduct ? linkedProduct.name : ''),
  );
  const [preferredDistrict, setPreferredDistrict] = useState<string>(
    () => searchParams.get('district') || linkedProduct?.district || '',
  );
  const [budgetInr, setBudgetInr] = useState<string>(() => searchParams.get('budget') || '');
  const [neededBy, setNeededBy] = useState<string>(() => {
    const raw = searchParams.get('neededBy');
    return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : getFutureIsoDate(21);
  });
  const [deliveryCity, setDeliveryCity] = useState<string>(
    () => searchParams.get('city') || 'Lucknow',
  );
  const [rawText, setRawText] = useState<string>(
    () => searchParams.get('rawText') || '',
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedOrderId, setSavedOrderId] = useState<string | null>(null);

  const plan = useMemo(() => {
    const numericBudget = Number(budgetInr);
    return matchBulkOrder(
      {
        rawText:
          rawText.trim() ||
          `${quantity} ${productQuery.trim() || category} for ${deliveryCity}`,
        category,
        quantity,
        productQuery: productQuery.trim() || undefined,
        preferredDistrict: preferredDistrict || undefined,
        budgetInr:
          Number.isFinite(numericBudget) && numericBudget > 0 ? numericBudget : undefined,
        neededBy,
        deliveryCity,
      },
      producers,
      products,
    );
  }, [
    rawText,
    category,
    quantity,
    productQuery,
    preferredDistrict,
    budgetInr,
    neededBy,
    deliveryCity,
    producers,
    products,
  ]);

  const handleSubmitOrder = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setSavedOrderId(null);

    if (!firebaseUser) {
      navigate('/login');
      return;
    }

    if (source !== 'firestore') {
      setSubmitError(
        lang === 'hi'
          ? 'ऑर्डर सेव करने से पहले ऊपर दिए गए "नमूना सूची लोड करें" बटन को दबाकर Firestore डेटा लोड करें।'
          : 'Please click "Load sample catalog" above first so the core workshops exist in Firestore.',
      );
      return;
    }

    if (plan.shortfall > 0) {
      setSubmitError(
        lang === 'hi'
          ? 'कमी वाले ऑर्डर को सेव नहीं किया जा सकता। कृपया मात्रा कम करें या तारीख बढ़ाएँ।'
          : 'Cannot save an order with a shortfall. Reduce quantity or extend the deadline.',
      );
      return;
    }

    if (!plan.canPersistToFirestore) {
      setSubmitError(
        lang === 'hi'
          ? 'इस ऑर्डर में क्षेत्रीय डायरेक्टरी उत्पाद हैं जो अभी लाइव Firestore सीड में सेव नहीं हैं। आप मुरादाबाद, फिरोज़ाबाद, सहारनपुर, कन्नौज, वाराणसी, लखनऊ या बुलंदशहर (खुर्जा) के मुख्य शिल्प ऑर्डर कर सकते हैं।'
          : 'This split includes regional directory entries not yet stored in the live Firestore seed. Try core crafts from Moradabad, Firozabad, Saharanpur, Kannauj, Varanasi, Lucknow, or Bulandshahr (Khurja).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await saveOrderProposalToFirestore(plan, firebaseUser.uid);
      setSavedOrderId(result.orderId);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not save order proposal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <CatalogStatusBanner />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-sm text-[#635A50]">
          <Link to="/" className="text-[#1E2852] font-medium hover:underline">
            {t.breadcrumbHome}
          </Link>
          <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-[#1F1B18] font-medium">
            {lang === 'hi' ? 'थोक ऑर्डर बनाएँ' : 'Bulk order builder'}
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#DDD2C0] pb-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'थोक ऑर्डर बनाएँ और बाँटें' : 'Build & Split a Bulk Order'}
            </h1>
            <p className="mt-1 text-sm sm:text-base text-[#635A50]">
              {lang === 'hi'
                ? 'विवरण भरें या सहायक से सीधे ऑर्डर तैयार करवाएँ।'
                : 'Fill your requirement below, or let Sahayak search and prepare the split automatically.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openSahayakWithQuestion(
                lang === 'hi'
                  ? 'लखनऊ के लिए 20 दिनों में 1000 पीतल दीयों का थोक ऑर्डर तैयार करो'
                  : 'Order 1000 brass diyas for Lucknow within 20 days',
              )
            }
            className="min-h-[48px] px-4 rounded-sm border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <MessageCircleQuestion className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{lang === 'hi' ? 'सहायक से ऑर्डर बनवाएँ' : 'Let Sahayak build order'}</span>
          </button>
        </div>

        {savedOrderId && (
          <div className="bg-[#FAF7F1] border border-[#2A6345] rounded-sm p-5 space-y-3">
            <StatusText
              tone="success"
              label={
                lang === 'hi'
                  ? 'थोक ऑर्डर प्रस्ताव Firebase में सेव हो गया है!'
                  : 'Bulk order proposal saved to Firebase Firestore!'
              }
            />
            <p className="text-sm text-[#635A50] tabular-nums">
              {lang === 'hi' ? 'ऑर्डर संदर्भ संख्या' : 'Order Reference'}:{' '}
              <span className="font-semibold text-[#1F1B18]">{savedOrderId}</span>
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/orders"
                className="min-h-[48px] px-5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-bold inline-flex items-center gap-2"
              >
                <span>{lang === 'hi' ? 'मेरे ऑर्डर देखें' : 'View My Orders'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/products"
                className="min-h-[48px] px-4 rounded-sm border border-[#1E2852] text-[#1E2852] text-sm font-semibold inline-flex items-center"
              >
                {t.heroSecondaryCta}
              </Link>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Requirement Form */}
          <div className="lg:col-span-5 bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? '1. अपनी आवश्यकता' : '1. Your Requirement'}
            </h2>

            <div
              role="tablist"
              aria-label={lang === 'hi' ? 'ऑर्डर प्रकार' : 'Order type'}
              className="grid grid-cols-2 border border-[#DDD2C0] bg-[#F6F1E7] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={orderMode === 'retail'}
                onClick={() => handleModeSwitch('retail')}
                className={`min-h-[44px] px-3 text-sm font-medium transition-colors cursor-pointer ${
                  orderMode === 'retail'
                    ? 'bg-[#1E2852] text-[#FAF7F1]'
                    : 'text-[#635A50] hover:text-[#1F1B18]'
                }`}
              >
                {lang === 'hi' ? 'रिटेल (1–10 नग)' : 'Retail (1–10 pcs)'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={orderMode === 'bulk'}
                onClick={() => handleModeSwitch('bulk')}
                className={`min-h-[44px] px-3 text-sm font-medium transition-colors cursor-pointer ${
                  orderMode === 'bulk'
                    ? 'bg-[#1E2852] text-[#FAF7F1]'
                    : 'text-[#635A50] hover:text-[#1F1B18]'
                }`}
              >
                {lang === 'hi' ? 'थोक (10+ नग)' : 'Bulk (10+ pcs)'}
              </button>
            </div>

            <div>
              <label htmlFor="order-cat" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                {t.filterCategory}
              </label>
              <select
                id="order-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as CraftCategory)}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="order-qty" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                  {lang === 'hi' ? 'कुल मात्रा (नग)' : 'Quantity (pieces)'}
                </label>
                <input
                  id="order-qty"
                  type="number"
                  min={orderMode === 'retail' ? 1 : 10}
                  max={orderMode === 'retail' ? 10 : 100000}
                  required
                  value={quantity}
                  onChange={(e) => {
                    const nextVal = Math.max(1, Math.round(Number(e.target.value) || 1));
                    setQuantity(orderMode === 'retail' ? Math.min(10, nextVal) : Math.min(100_000, nextVal));
                  }}
                  className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] tabular-nums focus:outline-2 focus:outline-[#1E2852]"
                />
              </div>

              <div>
                <label htmlFor="order-date" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                  {lang === 'hi' ? 'कब तक चाहिए' : 'Needed by'}
                </label>
                <input
                  id="order-date"
                  type="date"
                  required
                  value={neededBy}
                  onChange={(e) => setNeededBy(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="order-query" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                {lang === 'hi' ? 'ख़ास उत्पाद (वैकल्पिक)' : 'Specific item keyword (optional)'}
              </label>
              <input
                id="order-query"
                type="text"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder={lang === 'hi' ? 'जैसे: दीया, उरली, साड़ी, स्टोल' : 'e.g. diya, urli, stole, kulhad'}
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] placeholder:text-[#635A50] focus:outline-2 focus:outline-[#1E2852]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="order-district" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                  {lang === 'hi' ? 'पसंदीदा जिला (वैकल्पिक)' : 'Preferred district (optional)'}
                </label>
                <select
                  id="order-district"
                  value={preferredDistrict}
                  onChange={(e) => setPreferredDistrict(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
                >
                  <option value="">{t.filterAll}</option>
                  {ALL_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>
                      {getDistrictLabel(dist, lang, DISTRICT_HINDI_MAP)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="order-city" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                  {lang === 'hi' ? 'डिलीवरी शहर' : 'Delivery city'}
                </label>
                <input
                  id="order-city"
                  type="text"
                  required
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] focus:outline-2 focus:outline-[#1E2852]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="order-budget" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                {lang === 'hi' ? 'अधिकतम बजट ₹ (वैकल्पिक)' : 'Max budget in ₹ (optional)'}
              </label>
              <input
                id="order-budget"
                type="number"
                min={1}
                value={budgetInr}
                onChange={(e) => setBudgetInr(e.target.value)}
                placeholder="e.g. 150000"
                className="w-full min-h-[48px] px-3 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] tabular-nums placeholder:text-[#635A50] focus:outline-2 focus:outline-[#1E2852]"
              />
            </div>

            <div>
              <label htmlFor="order-notes" className="block text-sm font-semibold text-[#1F1B18] mb-1.5">
                {lang === 'hi' ? 'ऑर्डर विवरण / नोट' : 'Order note'}
              </label>
              <textarea
                id="order-notes"
                rows={2}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={lang === 'hi' ? 'कोई अतिरिक्त ज़रूरत लिखें...' : 'Optional packing or festive note...'}
                className="w-full px-3 py-2.5 rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1F1B18] placeholder:text-[#635A50] focus:outline-2 focus:outline-[#1E2852]"
              />
            </div>
          </div>

          {/* Right: Live Deterministic Multi-Workshop Split */}
          <div className="lg:col-span-7 bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#ECE4D6] pb-3.5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
                  {orderMode === 'retail'
                    ? lang === 'hi'
                      ? '2. सीधा कार्यशाला आवंटन'
                      : '2. Direct Workshop Allocation'
                    : lang === 'hi'
                      ? '2. कार्यशालाओं में बँटवारा'
                      : '2. Fair Multi-Workshop Split'}
                </h2>
                <p className="text-xs text-[#635A50] mt-0.5">
                  {orderMode === 'retail'
                    ? lang === 'hi'
                      ? `छोटे ऑर्डर (1–10 नग) · ${formatShortDate(plan.neededBy, lang)} तक`
                      : `Retail direct (1–10 pcs) · By ${formatShortDate(plan.neededBy, lang)}`
                    : lang === 'hi'
                      ? `${formatShortDate(plan.neededBy, lang)} तक (${plan.daysLeft} दिन शेष) · कीमत व रेटिंग के आधार पर मिलान`
                      : `By ${formatShortDate(plan.neededBy, lang)} (${plan.daysLeft} days left) · Sorted by price, then rating`}
                </p>
              </div>
              <span className="text-xs text-[#635A50]">{t.sampleDataLabel}</span>
            </div>

            {loading ? (
              <p className="text-sm text-[#635A50]">{t.loadingCatalog}</p>
            ) : (
              <>
                {/* Summary KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm p-4">
                  <div>
                    <p className="text-xs text-[#635A50]">
                      {lang === 'hi' ? 'अनुमानित कुल मूल्य' : 'Estimated total'}
                    </p>
                    <p className="text-xl font-bold text-[#1F1B18] tabular-nums mt-0.5">
                      {formatInr(plan.totalInr)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#635A50]">
                      {lang === 'hi' ? 'मिली मात्रा' : 'Allocated'}
                    </p>
                    <p className="text-xl font-bold text-[#1F1B18] tabular-nums mt-0.5">
                      {formatNumber(plan.allocatedQuantity)} / {formatNumber(plan.quantity)}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <p className="text-xs text-[#635A50]">
                      {lang === 'hi' ? 'कार्यशालाएँ' : 'Workshops'}
                    </p>
                    <p className="text-xl font-bold text-[#1E2852] tabular-nums mt-0.5">
                      {plan.allocations.length}
                    </p>
                  </div>
                </div>

                {/* Status Banners (Icon + Text, never color alone) */}
                {plan.shortfall > 0 ? (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-sm bg-[#FAF0EE] border border-[#9E2F26] text-[#9E2F26] text-sm">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                    <p>
                      {lang === 'hi'
                        ? `क्षमता की कमी: ${formatNumber(plan.shortfall)} नग कम पड़ रहे हैं। कृपया मात्रा घटाएँ या तारीख आगे बढ़ाएँ।`
                        : `Shortfall of ${formatNumber(plan.shortfall)} pieces within ${plan.daysLeft} days. Reduce quantity or extend the delivery date.`}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-sm bg-[#EEF4EF] border border-[#2A6345] text-[#2A6345] text-sm">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                    <p>
                      {lang === 'hi'
                        ? `पूरी मात्रा (${formatNumber(plan.allocatedQuantity)} नग) ${plan.allocations.length} कार्यशालाओं में मिल गई है।`
                        : `Full quantity (${formatNumber(plan.allocatedQuantity)} pieces) matched across ${plan.allocations.length} workshops.`}
                    </p>
                  </div>
                )}

                {plan.overBudget && plan.budgetInr && (
                  <StatusText
                    tone="warning"
                    label={
                      lang === 'hi'
                        ? `चेतावनी: कुल मूल्य आपके बजट (${formatInr(plan.budgetInr)}) से अधिक है।`
                        : `Over budget: Total exceeds your ${formatInr(plan.budgetInr)} limit.`
                    }
                  />
                )}

                {/* Allocation Lines */}
                {plan.allocations.length === 0 ? (
                  <p className="text-sm text-[#635A50] py-4 text-center">
                    {lang === 'hi'
                      ? 'इस समय-सीमा और श्रेणी में कोई उपलब्ध उत्पाद नहीं मिला।'
                      : 'No eligible workshops match this category and delivery deadline.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#ECE4D6] border border-[#DDD2C0] rounded-sm overflow-hidden">
                    {plan.allocations.map((line) => (
                      <div
                        key={line.productId}
                        className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-[#FAF7F1]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-[#1F1B18]">
                            <Package className="w-4 h-4 text-[#1E2852] shrink-0" aria-hidden="true" />
                            <Link
                              to={`/products/${encodeURIComponent(line.productId)}`}
                              className="hover:text-[#1E2852] hover:underline truncate"
                            >
                              {lang === 'hi' ? line.productNameHi : line.productName}
                            </Link>
                          </div>
                          <p className="text-xs text-[#635A50] mt-0.5">
                            {lang === 'hi' ? line.producerNameHi : line.producerName} ·{' '}
                            {getDistrictLabel(line.district, lang, DISTRICT_HINDI_MAP)} ·{' '}
                            {line.leadDays} {lang === 'hi' ? 'दिन' : 'days'}
                          </p>
                        </div>
                        <div className="text-left sm:text-right shrink-0 tabular-nums">
                          <p className="text-sm font-bold text-[#1F1B18]">
                            {formatNumber(line.quantity)} × {formatInr(line.unitPriceInr)}
                          </p>
                          <p className="text-xs font-semibold text-[#1E2852]">
                            = {formatInr(line.subtotalInr)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!plan.canPersistToFirestore && plan.shortfall === 0 && (
                  <p className="text-xs text-[#635A50] leading-relaxed">
                    {lang === 'hi'
                      ? 'नोट: इस विभाजन में क्षेत्रीय डायरेक्टरी प्रविष्टियाँ हैं जिन्हें अभी लाइव Firestore सीड में नहीं जोड़ा गया है। पूर्ण डेटाबेस सेविंग के लिए मुरादाबाद, फिरोज़ाबाद, सहारनपुर, कन्नौज, वाराणसी, लखनऊ या बुलंदशहर (खुर्जा) के मुख्य शिल्प चुनें।'
                      : 'Note: This split includes regional GI directory entries not yet seeded into Firestore. Use core cluster crafts (Moradabad, Firozabad, Saharanpur, Kannauj, Varanasi, Lucknow, Bulandshahr / Khurja) to save directly to Firestore.'}
                  </p>
                )}

                {submitError && <StatusText tone="error" label={submitError} className="break-words" />}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={submitting || plan.shortfall > 0}
                    className="min-h-[52px] px-6 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] disabled:opacity-50 text-[#FAF7F1] text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    {submitting && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
                    <span>
                      {!firebaseUser
                        ? lang === 'hi'
                          ? 'प्रस्ताव सेव करने के लिए लॉगिन करें'
                          : 'Sign in to submit proposal'
                        : lang === 'hi'
                          ? 'ऑर्डर प्रस्ताव सेव करें'
                          : 'Submit Order Proposal'}
                    </span>
                  </button>
                  <Link
                    to="/orders"
                    className="min-h-[52px] px-4 text-[#1E2852] font-semibold hover:underline inline-flex items-center"
                  >
                    {lang === 'hi' ? 'मेरे ऑर्डर देखें' : 'View My Orders'}
                  </Link>
                </div>

                <p className="text-xs text-[#635A50] border-t border-[#ECE4D6] pt-3">
                  {t.notYetVerified} · {t.qrNote}
                </p>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
