import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bell,
  Bookmark,
  CheckCircle2,
  ClipboardList,
  Compass,
  Layers,
  Loader2,
  Newspaper,
  Scale,
  Send,
  Sparkles,
} from 'lucide-react';
import { MultiSupplierDraftPanel } from '../components/MultiSupplierDraftPanel';
import { ProductCard } from '../components/ProductCard';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useBuyMode } from '../context/BuyModeContext';
import { useCatalog } from '../context/CatalogContext';
import { useCompare } from '../context/CompareContext';
import { useLanguage } from '../context/LanguageContext';
import { useMultiSupplierCart } from '../context/MultiSupplierCartContext';
import { useSaved } from '../context/SavedContext';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import {
  fetchPublishedFeedPosts,
  hasBuyerCapability,
  hasProducerCapability,
} from '../lib/businessPostService';
import { formatInr, formatShortDate } from '../lib/format';
import { getCategoryLabel, getDistrictLabel } from '../lib/i18n';
import {
  awardQuotesAtomic,
  createRequirement,
  fetchBuyerRequirements,
  fetchQuotesForRequirement,
  fetchRequirementById,
  fetchUserNotifications,
  inviteSuppliersToRequirement,
  markNotificationRead,
} from '../lib/marketplaceService';
import {
  getFutureIsoDate,
  matchBulkOrder,
  type ExtendedAllocationLine,
} from '../lib/orderMatcher';
import { Link, useRouter } from '../lib/router';
import type { CraftCategory } from '../types/catalog';
import type {
  AppNotification,
  BusinessPost,
  MarketplaceRequirement,
  SupplierQuote,
} from '../types/marketplace';

type BuyerTab = 'feed' | 'draft' | 'new' | 'requirements' | 'notifications';

const CATEGORIES: CraftCategory[] = ['brass', 'glass', 'wood', 'perfume', 'pottery', 'textile', 'leather', 'food', 'craft'];

export function BuyerDashboardPage({ requirementId }: { requirementId?: string }) {
  const { lang } = useLanguage();
  const { authReady, firebaseUser, profile, userBusinesses, refreshNotifications, saveProfile } = useAuth();
  const { approvedBusinesses, producers, products } = useCatalog();
  const { mode, setMode } = useBuyMode();
  const { savedIds } = useSaved();
  const { compareIds, setOpen: setCompareOpen } = useCompare();
  const { summary: draftSummary } = useMultiSupplierCart();
  const { location, searchParams, navigate } = useRouter();

  const [tab, setTab] = useState<BuyerTab>(() => {
    if (requirementId) return 'requirements';
    if (location.pathname.startsWith('/requirements/new')) return 'new';
    const tabParam = searchParams.get('tab');
    if (
      tabParam === 'feed' ||
      tabParam === 'draft' ||
      tabParam === 'new' ||
      tabParam === 'requirements' ||
      tabParam === 'notifications'
    ) {
      return tabParam;
    }
    return 'feed';
  });
  const [requirements, setRequirements] = useState<MarketplaceRequirement[]>([]);
  const [feedPosts, setFeedPosts] = useState<BusinessPost[]>([]);
  const [feedCategory, setFeedCategory] = useState<CraftCategory | 'all'>('all');
  const [selectedReq, setSelectedReq] = useState<MarketplaceRequirement | null>(null);
  const [reqQuotes, setReqQuotes] = useState<SupplierQuote[]>([]);
  const [awardQuantities, setAwardQuantities] = useState<Record<string, string>>({});
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Requirement builder form
  const [rawText, setRawText] = useState('');
  const [category, setCategory] = useState<CraftCategory>('brass');
  const [quantity, setQuantity] = useState('100');
  const [budgetInr, setBudgetInr] = useState('');
  const [preferredDistrict, setPreferredDistrict] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('Lucknow');
  const [neededBy, setNeededBy] = useState(getFutureIsoDate(21));
  const [specs, setSpecs] = useState('');
  const [preferGi, setPreferGi] = useState(false);
  const [customPackaging, setCustomPackaging] = useState(false);
  const [visibility, setVisibility] = useState<'invited' | 'open_to_suppliers'>('invited');
  const [parsedNote, setParsedNote] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [selectedInviteIds, setSelectedInviteIds] = useState<string[]>([]);

  useEffect(() => {
    if (requirementId) {
      setTab('requirements');
    } else if (location.pathname === '/requirements/new') {
      setTab('new');
      const catParam = searchParams.get('category') as CraftCategory | null;
      const distParam = searchParams.get('district');
      if (catParam && CATEGORIES.includes(catParam)) setCategory(catParam);
      if (distParam && ALL_DISTRICTS.includes(distParam)) setPreferredDistrict(distParam);
    } else {
      const tabParam = searchParams.get('tab');
      if (
        tabParam === 'feed' ||
        tabParam === 'draft' ||
        tabParam === 'new' ||
        tabParam === 'requirements' ||
        tabParam === 'notifications'
      ) {
        setTab(tabParam);
      }
    }
  }, [location.pathname, requirementId, searchParams]);

  const loadBuyerData = useCallback(async () => {
    const postsPromise = fetchPublishedFeedPosts(20).catch(() => []);
    if (!firebaseUser) {
      const posts = await postsPromise;
      setFeedPosts(posts);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [reqs, notifs, posts] = await Promise.all([
        fetchBuyerRequirements(firebaseUser.uid).catch(() => []),
        fetchUserNotifications(firebaseUser.uid).catch(() => []),
        postsPromise,
      ]);
      setRequirements(reqs);
      setNotifications(notifs);
      setFeedPosts(posts);

      const targetId = requirementId || selectedReq?.id;
      if (targetId) {
        const found = reqs.find((r) => r.id === targetId) || (await fetchRequirementById(targetId));
        if (found) {
          setSelectedReq(found);
          const qs = await fetchQuotesForRequirement(found.id, firebaseUser.uid);
          setReqQuotes(qs);
          const map: Record<string, string> = {};
          for (const q of qs) {
            map[q.id] = String(q.quantityOffered);
          }
          setAwardQuantities(map);
          setTab('requirements');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load buyer workspace.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, requirementId, selectedReq?.id]);

  useEffect(() => {
    if (authReady) void loadBuyerData();
  }, [authReady, loadBuyerData]);

  // Live deterministic match preview for the currently drafted requirement
  const matchPreview = useMemo(() => {
    return matchBulkOrder(
      {
        rawText: rawText || `${quantity} ${category}`,
        category,
        quantity: Number(quantity) || 10,
        budgetInr: budgetInr ? Number(budgetInr) : undefined,
        preferredDistrict: preferredDistrict || undefined,
        deliveryCity,
        neededBy,
      },
      producers,
      products,
    );
  }, [rawText, category, quantity, budgetInr, preferredDistrict, deliveryCity, neededBy, producers, products]);

  // AI-assisted requirement parser (explicit confirmation before publish)
  const handleParseWithAi = async () => {
    if (!rawText.trim() || rawText.trim().length < 6) {
      setErrorMsg(lang === 'hi' ? 'कृपया पहले अपनी मांग लिखें।' : 'Enter a short requirement description first.');
      return;
    }
    setParsing(true);
    setErrorMsg(null);
    setParsedNote(null);
    try {
      const resp = await fetch('/api/requirements/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawText.trim(), lang }),
      });
      const data = (await resp.json()) as {
        category?: CraftCategory;
        quantity?: number;
        budgetInr?: number;
        preferredDistrict?: string;
        deliveryCity?: string;
        neededBy?: string;
        notes?: string;
        source?: string;
      };
      if (!resp.ok) throw new Error('Could not parse requirement.');
      if (data.category && CATEGORIES.includes(data.category)) setCategory(data.category);
      if (data.quantity && data.quantity > 0) setQuantity(String(data.quantity));
      if (data.budgetInr && data.budgetInr > 0) setBudgetInr(String(data.budgetInr));
      if (data.preferredDistrict) setPreferredDistrict(data.preferredDistrict);
      if (data.deliveryCity) setDeliveryCity(data.deliveryCity);
      if (data.neededBy && /^\d{4}-\d{2}-\d{2}$/.test(data.neededBy)) setNeededBy(data.neededBy);
      setParsedNote(
        data.notes ||
          (lang === 'hi'
            ? 'विवरण भर दिए गए हैं — प्रकाशित करने से पहले कृपया जाँच लें।'
            : 'Fields filled from your note. Please review and confirm before publishing.'),
      );
    } catch {
      setErrorMsg(lang === 'hi' ? 'अभी ऑटो-पार्स उपलब्ध नहीं है, कृपया फ़ॉर्म भरें।' : 'Auto-parse is unavailable right now. You can fill the form directly.');
    } finally {
      setParsing(false);
    }
  };

  const handlePublishRequirement = async (event: FormEvent) => {
    event.preventDefault();
    if (!firebaseUser) return;
    setBusy('publish-req');
    setErrorMsg(null);
    setNotice(null);
    try {
      const reqId = await createRequirement({
        buyerUid: firebaseUser.uid,
        rawText: rawText.trim() || `${quantity} pcs ${category} for ${deliveryCity}`,
        category,
        specifications: specs,
        quantity: Number(quantity) || 10,
        budgetInr: budgetInr ? Number(budgetInr) : undefined,
        preferredDistrict: preferredDistrict || undefined,
        deliveryCity,
        neededBy,
        preferGi,
        customPackaging,
        visibility,
      });

      setNotice(
        lang === 'hi'
          ? 'आवश्यकता प्रकाशित हो गई! अब नीचे सत्यापित व्यवसायों को RFQ भेजें।'
          : 'Requirement published! Select suppliers below to send RFQ invitations.',
      );
      await loadBuyerData();
      navigate(`/requirements/${reqId}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not publish requirement.');
    } finally {
      setBusy(null);
    }
  };

  const handleSendInvites = async () => {
    if (!selectedReq || selectedInviteIds.length === 0) return;
    const chosen = approvedBusinesses.filter((b) => selectedInviteIds.includes(b.businessId));
    if (chosen.length === 0) return;
    setBusy('send-invites');
    setErrorMsg(null);
    try {
      const count = await inviteSuppliersToRequirement({
        requirement: selectedReq,
        suppliers: chosen.map((b) => ({
          businessId: b.businessId,
          ownerUid: b.ownerUid,
          businessName: b.displayName,
        })),
      });
      setSelectedInviteIds([]);
      setNotice(
        lang === 'hi'
          ? `${count} व्यवसायों को RFQ आमंत्रण भेज दिया गया।`
          : `Sent ${count} RFQ invitation(s). Suppliers have been notified in-app.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send RFQ invitations.');
    } finally {
      setBusy(null);
    }
  };

  const handleAwardQuotes = async (selectedQuotes: SupplierQuote[]) => {
    if (!selectedReq || selectedQuotes.length === 0) return;
    setBusy('award');
    setErrorMsg(null);
    setNotice(null);
    try {
      const awards = selectedQuotes.map((q) => ({
        quote: q,
        quantity: Math.max(1, Math.min(q.quantityOffered, Number(awardQuantities[q.id] ?? q.quantityOffered))),
      }));
      const { orderId } = await awardQuotesAtomic({
        requirement: selectedReq,
        awards,
        idempotencyKey: `${selectedReq.id}-${awards.map((a) => a.quote.id).sort().join('_')}`,
      });
      setNotice(
        lang === 'hi'
          ? `कोटेशन आवंटित किए गए! ऑर्डर ID: ${orderId}`
          : `Quotes awarded atomically! Created order ${orderId} and reserved live capacity.`,
      );
      await loadBuyerData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not award quote(s).');
    } finally {
      setBusy(null);
    }
  };

  const handleMarkRead = async (n: AppNotification) => {
    if (n.read) return;
    await markNotificationRead(n.id);
    setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, read: true } : item)));
    await refreshNotifications();
  };

  if (!authReady || loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-4 animate-pulse" aria-busy="true">
        <div className="h-9 w-64 bg-[#ECE4D6]" />
        <div className="h-64 bg-[#FAF7F1] border border-[#DDD2C0]" />
      </div>
    );
  }

  const handleEnableBuyerMode = async () => {
    if (!firebaseUser) return;
    setBusy('enable-buyer');
    setErrorMsg(null);
    try {
      const currentCaps = profile?.capabilities ?? [];
      const nextCaps = currentCaps.includes('consumer') ? currentCaps : [...currentCaps, 'consumer' as const];
      await saveProfile({
        displayName: profile?.displayName || firebaseUser.displayName || 'Buyer',
        role: profile?.role ?? 'buyer',
        capabilities: nextCaps,
        preferredLang: lang,
        phone: profile?.phone,
        district: profile?.district,
      });
      setNotice(
        lang === 'hi'
          ? 'खरीदार क्षमता आपके खाते में जोड़ दी गई है।'
          : 'Buyer sourcing capability enabled for your account.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not enable buyer mode.');
    } finally {
      setBusy(null);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 pt-10">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-8 space-y-4">
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'खरीदार फ़ीड एवं RFQ डैशबोर्ड' : 'Buyer Discovery & RFQ Dashboard'}
          </h1>
          <p className="text-sm text-[#635A50] leading-relaxed">
            {lang === 'hi'
              ? 'UP शिल्प अपडेट देखने, बहु-आपूर्तिकर्ता ड्राफ्ट बनाने, कोटेशन तुलना करने और थोक ऑर्डर देने के लिए खरीदार लॉगिन करें।'
              : 'Sign in as a buyer to explore UP craft listings and workshop updates, build multi-supplier RFQ drafts, compare quotes, and award bulk orders.'}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login/buyer"
              className="min-h-[48px] px-6 bg-[#1E2852] text-[#FAF7F1] font-semibold inline-flex items-center gap-2 rounded-sm"
            >
              <span>{lang === 'hi' ? 'खरीदार साइन इन' : 'Buyer Sign in'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/login/producer"
              className="min-h-[48px] px-5 border border-[#DDD2C0] text-[#1F1B18] font-medium inline-flex items-center rounded-sm"
            >
              {lang === 'hi' ? 'निर्माता / विक्रेता लॉगिन' : 'Producer Sign in'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isBuyerUser = hasBuyerCapability(profile?.capabilities, profile?.role);
  const isProducerUser = hasProducerCapability(profile?.capabilities, profile?.role) || userBusinesses.length > 0;
  const filteredFeedProducts = (
    feedCategory === 'all' ? products : products.filter((p) => p.category === feedCategory)
  ).slice(0, 12);
  const filteredFeedPosts =
    feedCategory === 'all'
      ? feedPosts
      : feedPosts.filter((p) => !p.category || p.category === feedCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      {!isBuyerUser && isProducerUser && (
        <div className="bg-[#FAF7F1] border border-[#9A7434] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#1F1B18]">
            {lang === 'hi'
              ? 'आपका खाता अभी मुख्य रूप से निर्माता / विक्रेता मोड में है। आप उत्पाद बेचने के लिए विक्रेता डैशबोर्ड पर जा सकते हैं या खरीदार मोड भी जोड़ सकते हैं।'
              : 'Your account is currently focused on Producer / Seller mode. You can manage your business in the Seller Hub or also enable Buyer sourcing on this account.'}
          </p>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              disabled={busy === 'enable-buyer'}
              onClick={() => void handleEnableBuyerMode()}
              className="min-h-[40px] px-3.5 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-60"
            >
              {lang === 'hi' ? 'खरीदार मोड जोड़ें' : 'Enable Buyer Mode'}
            </button>
            <Link
              to="/seller/dashboard"
              className="min-h-[40px] px-3.5 border border-[#DDD2C0] text-xs font-medium text-[#1F1B18] inline-flex items-center rounded-sm"
            >
              {lang === 'hi' ? 'विक्रेता डैशबोर्ड' : 'Seller Dashboard'}
            </Link>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#DDD2C0] pb-5">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
            {lang === 'hi' ? 'खरीदार कार्यक्षेत्र · 42 UP जिले' : 'Buyer Workspace · 42 UP Districts'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'खरीदार डैशबोर्ड' : 'Buyer Dashboard'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('draft')}
            className="min-h-[44px] px-4 border border-[#1E2852] text-[#1E2852] bg-[#FAF7F1] text-sm font-semibold inline-flex items-center gap-1.5 rounded-sm cursor-pointer tabular-nums"
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? `ड्राफ्ट (${draftSummary.totalQuantity})` : `Draft (${draftSummary.lineCount})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('new')}
            className="min-h-[44px] px-4 bg-[#1E2852] text-[#FAF7F1] text-sm font-semibold rounded-sm cursor-pointer"
          >
            {lang === 'hi' ? '+ नई मांग पोस्ट करें' : '+ Post Requirement'}
          </button>
        </div>
      </div>

      {errorMsg && <StatusText tone="error" label={errorMsg} />}
      {notice && <StatusText tone="success" label={notice} />}

      <div className="flex gap-1 overflow-x-auto border-b border-[#DDD2C0] pb-px -mx-4 px-4 sm:mx-0 sm:px-0">
        {[
          { id: 'feed' as BuyerTab, label: lang === 'hi' ? 'फ़ीड व लिस्टिंग' : 'Feed & Listings', icon: Compass },
          { id: 'draft' as BuyerTab, label: lang === 'hi' ? 'बहु-आपूर्तिकर्ता ड्राफ्ट' : 'Multi-Supplier Draft', icon: Layers, count: draftSummary.lineCount },
          { id: 'requirements' as BuyerTab, label: lang === 'hi' ? 'मेरी मांगें व कोटेशन' : 'My Requirements', icon: ClipboardList, count: requirements.length },
          { id: 'new' as BuyerTab, label: lang === 'hi' ? 'नई मांग बनाएँ' : 'Post Requirement', icon: Sparkles },
          { id: 'notifications' as BuyerTab, label: lang === 'hi' ? 'सूचनाएँ' : 'Notifications', icon: Bell, count: unreadCount },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] px-3.5 text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 border-b-2 cursor-pointer ${
                active ? 'border-[#1E2852] text-[#1E2852] font-semibold' : 'border-transparent text-[#635A50]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="text-[11px] tabular-nums font-semibold text-[#9E4B32]">({item.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Buyer Feed & Listings Tab */}
      {tab === 'feed' && (
        <div className="space-y-8">
          {/* Quick Controls Bar: Retail/Bulk, Saved, Compare */}
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="inline-flex items-center border border-[#DDD2C0] bg-[#ECE4D6] p-0.5 rounded-sm self-start">
              <button
                type="button"
                onClick={() => setMode('retail')}
                aria-pressed={mode === 'retail'}
                className={`min-h-[40px] px-3 text-xs font-semibold cursor-pointer rounded-xs ${
                  mode === 'retail' ? 'bg-[#1E2852] text-[#FAF7F1]' : 'text-[#1F1B18]'
                }`}
              >
                {lang === 'hi' ? 'फुटकर (1–10 नग)' : 'Retail (1–10 pcs)'}
              </button>
              <button
                type="button"
                onClick={() => setMode('bulk')}
                aria-pressed={mode === 'bulk'}
                className={`min-h-[40px] px-3 text-xs font-semibold cursor-pointer rounded-xs ${
                  mode === 'bulk' ? 'bg-[#1E2852] text-[#FAF7F1]' : 'text-[#1F1B18]'
                }`}
              >
                {lang === 'hi' ? 'थोक (10+ नग)' : 'Bulk (10+ pcs)'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link
                to="/products?saved=1"
                className="min-h-[40px] px-3 border border-[#DDD2C0] hover:border-[#1E2852] bg-[#F6F1E7] inline-flex items-center gap-1.5 font-medium text-[#1F1B18] tabular-nums"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#9A7434]" aria-hidden="true" />
                <span>{lang === 'hi' ? `सहेजे गए (${savedIds.length})` : `Saved (${savedIds.length})`}</span>
              </Link>
              <button
                type="button"
                disabled={compareIds.length === 0}
                onClick={() => setCompareOpen(true)}
                className="min-h-[40px] px-3 border border-[#DDD2C0] hover:border-[#1E2852] disabled:opacity-50 bg-[#F6F1E7] inline-flex items-center gap-1.5 font-medium text-[#1F1B18] cursor-pointer tabular-nums"
              >
                <Scale className="w-3.5 h-3.5 text-[#1E2852]" aria-hidden="true" />
                <span>{lang === 'hi' ? `तुलना (${compareIds.length}/3)` : `Compare (${compareIds.length}/3)`}</span>
              </button>
              <Link
                to="/products"
                className="min-h-[40px] px-3 border border-[#DDD2C0] hover:border-[#1E2852] bg-[#F6F1E7] inline-flex items-center gap-1 font-medium text-[#1E2852]"
              >
                <span>{lang === 'hi' ? 'सभी 42 जिले' : 'All 42 UP districts'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {(['all', ...CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFeedCategory(cat)}
                className={`min-h-[40px] px-3.5 text-xs font-medium whitespace-nowrap border cursor-pointer ${
                  feedCategory === cat
                    ? 'bg-[#1E2852] text-[#FAF7F1] border-[#1E2852]'
                    : 'bg-[#FAF7F1] text-[#1F1B18] border-[#DDD2C0] hover:border-[#9A7434]'
                }`}
              >
                {cat === 'all' ? (lang === 'hi' ? 'सभी शिल्प' : 'All crafts') : getCategoryLabel(cat, lang)}
              </button>
            ))}
          </div>

          {/* Workshop Posts & Updates Feed */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#DDD2C0] pb-2">
              <h2 className="font-display text-2xl font-semibold text-[#1F1B18] flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-[#9E4B32]" aria-hidden="true" />
                <span>{lang === 'hi' ? 'कार्यशाला अपडेट व पोस्ट' : 'Workshop Updates & Posts'}</span>
              </h2>
              <span className="text-xs text-[#635A50] tabular-nums">
                {filteredFeedPosts.length} {lang === 'hi' ? 'प्रकाशित' : 'published'}
              </span>
            </div>
            {filteredFeedPosts.length === 0 ? (
              <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 text-sm text-[#635A50]">
                {lang === 'hi'
                  ? 'अभी इस श्रेणी में कोई प्रकाशित कार्यशाला पोस्ट नहीं है। जैसे ही उत्पादक लाइव अपडेट साझा करेंगे, वे यहाँ दिखाई देंगे।'
                  : 'No published workshop posts in this category yet. As UP producers publish batch updates and stories from their seller workspaces, they will appear right here.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFeedPosts.map((post) => (
                  <article key={post.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wide">
                      <span className="font-semibold text-[#9E4B32]">{post.postType.replace(/_/g, ' ')}</span>
                      <span className="text-[#635A50] tabular-nums">{formatShortDate(post.updatedAt, lang)}</span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#1F1B18] leading-snug">{post.title}</h3>
                    <p className="text-sm text-[#635A50] leading-relaxed line-clamp-3 flex-1">{post.body}</p>
                    <div className="pt-2 border-t border-[#ECE4D6] flex items-center justify-between gap-2 text-xs">
                      <Link
                        to={`/business/${encodeURIComponent(post.businessId)}`}
                        className="font-semibold text-[#1E2852] hover:underline truncate"
                      >
                        {post.businessName}
                      </Link>
                      <span className="text-[#635A50] shrink-0">
                        {getDistrictLabel(post.district, lang, DISTRICT_HINDI_MAP)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* UP Craft Listings Grid */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#DDD2C0] pb-2">
              <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
                {lang === 'hi' ? 'UP शिल्प सूची' : 'UP Craft Listings'}
              </h2>
              <button
                type="button"
                onClick={() => setTab('draft')}
                className="text-xs font-semibold text-[#1E2852] hover:underline cursor-pointer tabular-nums"
              >
                {lang === 'hi'
                  ? `ड्राफ्ट देखें (${draftSummary.lineCount}) →`
                  : `Review multi-supplier draft (${draftSummary.lineCount}) →`}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredFeedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Multi-Supplier Draft Tab */}
      {tab === 'draft' && (
        <div className="max-w-3xl">
          <MultiSupplierDraftPanel
            variant="inline"
            onSubmitted={(id) => navigate(`/requirements/${id}`)}
          />
        </div>
      )}

      {/* Requirement Builder */}
      {tab === 'new' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handlePublishRequirement} className="lg:col-span-7 bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="req-raw" className="block text-sm font-semibold text-[#1F1B18]">
                {lang === 'hi' ? 'अपनी ज़रूरत अपनी भाषा में लिखें' : 'Describe your requirement in plain English or Hindi'}
              </label>
              <textarea
                id="req-raw"
                rows={3}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={lang === 'hi' ? 'उदाहरण: मुझे लखनऊ में 20 दिन में 120 पीतल के दीये चाहिए, बजट ₹60,000' : 'e.g., Need 120 Moradabad brass diyas delivered to Lucknow in 20 days, budget ₹60,000'}
                className="w-full p-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
              />
              <button
                type="button"
                disabled={parsing}
                onClick={() => void handleParseWithAi()}
                className="min-h-[40px] px-3.5 border border-[#1E2852] text-[#1E2852] text-xs font-semibold inline-flex items-center gap-1.5 rounded-sm cursor-pointer disabled:opacity-60"
              >
                {parsing ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{lang === 'hi' ? 'AI से फ़ॉर्म भरें (जाँच के लिए)' : 'Auto-fill with AI (review before posting)'}</span>
              </button>
              {parsedNote && <p className="text-xs text-[#2D6A4F]">{parsedNote}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select value={category} onChange={(e) => setCategory(e.target.value as CraftCategory)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm">
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{getCategoryLabel(c, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Quantity *</label>
                <input required type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Target Total Budget (₹ optional)</label>
                <input type="number" min="1" value={budgetInr} onChange={(e) => setBudgetInr(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Preferred UP District (optional)</label>
                <select value={preferredDistrict} onChange={(e) => setPreferredDistrict(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm">
                  <option value="">Any UP district</option>
                  {ALL_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{getDistrictLabel(d, lang, DISTRICT_HINDI_MAP)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Delivery City *</label>
                <input required type="text" value={deliveryCity} onChange={(e) => setDeliveryCity(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Needed By *</label>
                <input required type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Specifications & Finish</label>
              <input type="text" value={specs} onChange={(e) => setSpecs(e.target.value)} placeholder="Size, finish, packaging needs" className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm" />
            </div>

            <div className="flex flex-wrap gap-5 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={preferGi} onChange={(e) => setPreferGi(e.target.checked)} className="w-4 h-4 accent-[#1E2852]" />
                <span>{lang === 'hi' ? 'GI रिकॉर्ड प्राथमिकता' : 'Prefer GI-tagged crafts'}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={customPackaging} onChange={(e) => setCustomPackaging(e.target.checked)} className="w-4 h-4 accent-[#1E2852]" />
                <span>{lang === 'hi' ? 'कस्टम पैकेजिंग' : 'Custom packaging'}</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-3 text-xs">
              <button
                type="button"
                onClick={() => setVisibility('invited')}
                className={`min-h-[40px] px-3 border cursor-pointer ${visibility === 'invited' ? 'bg-[#1E2852] text-white border-[#1E2852]' : 'border-[#DDD2C0]'}`}
              >
                {lang === 'hi' ? 'केवल आमंत्रित व्यवसाय' : 'Invited suppliers only'}
              </button>
              <button
                type="button"
                onClick={() => setVisibility('open_to_suppliers')}
                className={`min-h-[40px] px-3 border cursor-pointer ${visibility === 'open_to_suppliers' ? 'bg-[#1E2852] text-white border-[#1E2852]' : 'border-[#DDD2C0]'}`}
              >
                {lang === 'hi' ? 'सभी स्वीकृत आपूर्तिकर्ताओं के लिए खुला' : 'Open to approved suppliers'}
              </button>
            </div>

            <button
              type="submit"
              disabled={busy === 'publish-req'}
              className="min-h-[48px] px-6 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] font-semibold inline-flex items-center gap-2 rounded-sm cursor-pointer disabled:opacity-60"
            >
              {busy === 'publish-req' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{lang === 'hi' ? 'मांग प्रकाशित करें' : 'Confirm & Publish Requirement'}</span>
            </button>
          </form>

          {/* Deterministic Live Match Preview */}
          <aside className="lg:col-span-5 bg-[#FAF7F1] border border-[#DDD2C0] p-5 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'डिटरमिनिस्टिक मैच पूर्वावलोकन' : 'Live Deterministic Match Preview'}
            </h2>
            <div className="grid grid-cols-3 gap-2 text-xs border-y border-[#ECE4D6] py-3 tabular-nums">
              <div>
                <span className="text-[#635A50] block">{lang === 'hi' ? 'आवंटित' : 'Matched'}</span>
                <span className="font-semibold text-[#1F1B18]">{matchPreview.allocatedQuantity} / {matchPreview.quantity}</span>
              </div>
              <div>
                <span className="text-[#635A50] block">{lang === 'hi' ? 'कमी' : 'Shortfall'}</span>
                <span className={`font-semibold ${matchPreview.shortfall > 0 ? 'text-[#9E2F26]' : 'text-[#2D6A4F]'}`}>{matchPreview.shortfall}</span>
              </div>
              <div>
                <span className="text-[#635A50] block">{lang === 'hi' ? 'अनुमान' : 'Estimate'}</span>
                <span className="font-semibold text-[#1F1B18]">{formatInr(matchPreview.totalInr)}</span>
              </div>
            </div>
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto">
              {(matchPreview.allocations as ExtendedAllocationLine[]).map((line) => (
                <div key={`${line.productId}-${line.producerId}`} className="border border-[#ECE4D6] bg-[#F6F1E7] p-3 text-xs space-y-1">
                  <div className="flex justify-between gap-2 font-semibold text-[#1F1B18]">
                    <span className="truncate">{line.producerName}</span>
                    <span className="tabular-nums shrink-0">{line.quantity} pcs</span>
                  </div>
                  <p className="text-[#635A50]">
                    {line.district} · {formatInr(line.unitPriceInr)}/pc · {line.leadDays}d
                    {line.supplierRole === 'distributor' ? ' · Distributor' : ''}
                    {line.staleCapacity ? ' · Stale capacity' : ''}
                  </p>
                  {line.matchReasons && line.matchReasons.length > 0 && (
                    <p className="text-[11px] text-[#1E2852]">{line.matchReasons.join(' · ')}</p>
                  )}
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Requirements & Quotes Comparison */}
      {tab === 'requirements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            {requirements.length === 0 ? (
              <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 text-sm text-[#635A50] space-y-3">
                <p>{lang === 'hi' ? 'अभी कोई मांग पोस्ट नहीं की गई।' : 'No buyer requirements posted yet.'}</p>
                <button
                  type="button"
                  onClick={() => setTab('new')}
                  className="text-sm font-semibold text-[#1E2852] underline cursor-pointer"
                >
                  {lang === 'hi' ? 'पहली मांग बनाएं →' : 'Create your first requirement →'}
                </button>
              </div>
            ) : (
              requirements.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedReq(r);
                    void fetchQuotesForRequirement(r.id, firebaseUser.uid).then((qs) => {
                      setReqQuotes(qs);
                      const m: Record<string, string> = {};
                      qs.forEach((q) => {
                        m[q.id] = String(q.quantityOffered);
                      });
                      setAwardQuantities(m);
                    });
                  }}
                  className={`w-full text-left p-4 border cursor-pointer transition-colors ${
                    selectedReq?.id === r.id
                      ? 'bg-[#FAF7F1] border-[#1E2852]'
                      : 'bg-[#FAF7F1] border-[#DDD2C0] hover:border-[#9A7434]'
                  }`}
                >
                  <p className="text-[11px] uppercase tracking-wide font-semibold text-[#9E4B32]">
                    {getCategoryLabel(r.category, lang)} · {r.status.replace(/_/g, ' ')}
                  </p>
                  <p className="font-semibold text-[#1F1B18] mt-0.5 tabular-nums">
                    {r.quantity} pcs → {r.deliveryCity}
                  </p>
                  <p className="text-xs text-[#635A50] truncate mt-1">{r.rawText}</p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8 space-y-5">
            {!selectedReq ? (
              <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 text-sm text-[#635A50]">
                {lang === 'hi' ? 'विवरण देखने के लिए बाईं ओर से एक मांग चुनें।' : 'Select a requirement on the left to invite suppliers and compare quotes.'}
              </div>
            ) : (
              <>
                <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 space-y-2">
                  <p className="text-xs font-semibold uppercase text-[#9E4B32]">{selectedReq.status.replace(/_/g, ' ')}</p>
                  <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
                    {selectedReq.quantity} pcs · {getCategoryLabel(selectedReq.category, lang)}
                  </h2>
                  <p className="text-sm text-[#635A50]">{selectedReq.rawText}</p>
                  <p className="text-xs text-[#635A50] tabular-nums">
                    {selectedReq.deliveryCity} · Needed by {selectedReq.neededBy}
                    {selectedReq.budgetInr ? ` · Budget ${formatInr(selectedReq.budgetInr)}` : ''}
                  </p>
                </div>

                {/* Invite Approved Live Suppliers */}
                <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 space-y-3">
                  <h3 className="font-display text-xl font-semibold text-[#1F1B18] flex items-center gap-2">
                    <Send className="w-4 h-4 text-[#1E2852]" aria-hidden="true" />
                    <span>{lang === 'hi' ? 'स्वीकृत व्यवसायों को RFQ भेजें' : 'Invite Approved Businesses (RFQ)'}</span>
                  </h3>
                  {approvedBusinesses.length === 0 ? (
                    <p className="text-xs text-[#635A50]">
                      {lang === 'hi'
                        ? 'अभी कोई एडमिन-स्वीकृत लाइव व्यवसाय नहीं है। आप तब तक /order से सैंपल प्लानर आज़मा सकते हैं।'
                        : 'No admin-approved live businesses yet. Register and approve a business via /admin to test live RFQs, or use /order for the sample planner.'}
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {approvedBusinesses.map((biz) => {
                          const checked = selectedInviteIds.includes(biz.businessId);
                          return (
                            <label
                              key={biz.businessId}
                              className={`p-3 border flex items-center gap-2.5 text-xs cursor-pointer ${
                                checked ? 'border-[#1E2852] bg-[#F6F1E7]' : 'border-[#DDD2C0]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedInviteIds((prev) =>
                                    prev.includes(biz.businessId)
                                      ? prev.filter((id) => id !== biz.businessId)
                                      : [...prev, biz.businessId],
                                  )
                                }
                                className="w-4 h-4 accent-[#1E2852]"
                              />
                              <span className="min-w-0">
                                <span className="block font-semibold text-[#1F1B18] truncate">{biz.displayName}</span>
                                <span className="text-[#635A50]">{biz.district} · {biz.businessType}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={selectedInviteIds.length === 0 || busy === 'send-invites'}
                        onClick={() => void handleSendInvites()}
                        className="min-h-[44px] px-4 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-50"
                      >
                        {busy === 'send-invites' ? 'Sending…' : `Send RFQ (${selectedInviteIds.length})`}
                      </button>
                    </>
                  )}
                </div>

                {/* Quote Comparison Table */}
                <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 space-y-3">
                  <h3 className="font-display text-xl font-semibold text-[#1F1B18]">
                    {lang === 'hi' ? 'प्राप्त कोटेशन तुलना' : 'Supplier Quotes Comparison'}
                  </h3>
                  {reqQuotes.length === 0 ? (
                    <p className="text-sm text-[#635A50]">
                      {lang === 'hi' ? 'अभी तक कोई कोटेशन प्राप्त नहीं हुआ है।' : 'No quotes received yet for this requirement.'}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {reqQuotes.map((q) => (
                        <div key={q.id} className="border border-[#DDD2C0] bg-[#F6F1E7] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="space-y-1 text-sm">
                            <p className="font-semibold text-[#1F1B18]">{q.businessName}</p>
                            <p className="text-xs text-[#635A50] tabular-nums">
                              {q.quantityOffered} pcs @ {formatInr(q.unitPriceInr)}/pc · Lead {q.leadDays}d · MOQ {q.moq} · Status: {q.status}
                            </p>
                            {q.notes && <p className="text-xs text-[#635A50]">{q.notes}</p>}
                          </div>
                          {q.status === 'submitted' && (
                            <div className="flex items-center gap-2 shrink-0">
                              <input
                                type="number"
                                min="1"
                                max={q.quantityOffered}
                                value={awardQuantities[q.id] ?? String(q.quantityOffered)}
                                onChange={(e) =>
                                  setAwardQuantities((prev) => ({ ...prev, [q.id]: e.target.value }))
                                }
                                aria-label="Award quantity"
                                className="w-20 min-h-[44px] px-2 border border-[#DDD2C0] bg-[#FAF7F1] text-xs tabular-nums"
                              />
                              <button
                                type="button"
                                disabled={busy === 'award'}
                                onClick={() => void handleAwardQuotes([q])}
                                className="min-h-[44px] px-3.5 bg-[#2D6A4F] text-white text-xs font-semibold inline-flex items-center gap-1 rounded-sm cursor-pointer disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{lang === 'hi' ? 'चुनें' : 'Award'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Notifications Tab */}
      {tab === 'notifications' && (
        <div className="space-y-3 max-w-3xl">
          {notifications.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">
              {lang === 'hi' ? 'कोई नई सूचना नहीं है।' : 'You are all caught up — no notifications.'}
            </p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => void handleMarkRead(n)}
                className={`w-full text-left p-4 border cursor-pointer ${
                  n.read ? 'bg-[#FAF7F1] border-[#DDD2C0]' : 'bg-[#FAF7F1] border-[#1E2852]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-sm text-[#1F1B18]">{lang === 'hi' ? n.titleHi : n.titleEn}</p>
                  <span className="text-[11px] text-[#635A50] tabular-nums shrink-0">{formatShortDate(n.createdAt, lang)}</span>
                </div>
                <p className="text-xs text-[#635A50] mt-1">{lang === 'hi' ? n.bodyHi : n.bodyEn}</p>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
