import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Building2,
  Camera,
  CheckCircle2,
  Edit3,
  ExternalLink,
  ImagePlus,
  Inbox,
  Loader2,
  Newspaper,
  Package,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import {
  canManageBusinessResource,
  createBusinessPost,
  deleteBusinessPost,
  fetchPostsByOwner,
  hasProducerCapability,
  updateBusinessPost,
} from '../lib/businessPostService';
import {
  deriveCapacityBreakdown,
  getCapacityAgeDays,
  isCapacityStale,
} from '../lib/capacityService';
import { formatInr, formatShortDate } from '../lib/format';
import { getCategoryLabel, getDistrictLabel } from '../lib/i18n';
import { compressImageFile } from '../lib/imageUtils';
import {
  createLiveProduct,
  fetchProductsByOwner,
  updateLiveProductCapacity,
  updateLiveProductListing,
} from '../lib/marketplaceProductService';
import {
  fetchSupplierQuotes,
  fetchSupplierRfqInbox,
  reviseSupplierQuote,
  submitGiClaim,
  submitSupplierQuote,
  updateRfqStatus,
  withdrawSupplierQuote,
} from '../lib/marketplaceService';
import {
  fetchSupplierAllocations,
  respondToAllocationAtomic,
  updateAllocationStatusAtomic,
  type SavedAllocationSummary,
} from '../lib/orderService';
import {
  dataUrlToUploadBlob,
  formatWriteErrorMessage,
  uploadBusinessProductImage,
} from '../lib/productMediaService';
import { Link, useRouter } from '../lib/router';
import type { CraftCategory, Product } from '../types/catalog';
import type {
  AllocationStatus,
  BusinessPost,
  BusinessPostStatus,
  BusinessPostType,
  ProductClassification,
  RfqInvitation,
  SupplierQuote,
} from '../types/marketplace';

type SellerTab = 'overview' | 'products' | 'posts' | 'capacity' | 'rfqs' | 'quotes' | 'allocations' | 'gi';

const CATEGORIES: CraftCategory[] = ['brass', 'glass', 'wood', 'perfume', 'pottery', 'textile', 'leather', 'food', 'craft'];
const PRODUCT_CLASSIFICATIONS: ProductClassification[] = ['gi', 'odop', 'regional', 'standard'];
const POST_TYPES: Array<{ id: BusinessPostType; en: string; hi: string }> = [
  { id: 'workshop_update', en: 'Workshop Update', hi: 'कार्यशाला अपडेट' },
  { id: 'new_batch', en: 'New Batch Ready', hi: 'नया बैच तैयार' },
  { id: 'capacity_alert', en: 'Capacity Alert', hi: 'क्षमता सूचना' },
  { id: 'craft_story', en: 'Craft Story', hi: 'शिल्प कहानी' },
];

function initialTabFromPath(pathname: string): SellerTab {
  if (pathname.startsWith('/seller/products')) return 'products';
  if (pathname.startsWith('/seller/posts')) return 'posts';
  if (pathname.startsWith('/seller/capacity')) return 'capacity';
  if (pathname.startsWith('/seller/requirements')) return 'rfqs';
  if (pathname.startsWith('/seller/quotes')) return 'quotes';
  if (pathname.startsWith('/seller/orders')) return 'allocations';
  return 'overview';
}

function defaultValidUntil(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 14);
  return d.toISOString().slice(0, 10);
}

export function SellerDashboardPage() {
  const { lang } = useLanguage();
  const {
    authReady,
    firebaseUser,
    profile,
    isAdmin,
    userBusinesses,
    activeBusiness,
    activeBusinessId,
    setActiveBusinessId,
    hasProducerAccess,
    refreshBusinesses,
    saveProfile,
  } = useAuth();
  const { legacyLocalDrafts, clearLegacyLocalDrafts, refresh: refreshCatalog } = useCatalog();
  const { location } = useRouter();

  const [tab, setTab] = useState<SellerTab>(() => initialTabFromPath(location.pathname));
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [myPosts, setMyPosts] = useState<BusinessPost[]>([]);
  const [rfqs, setRfqs] = useState<RfqInvitation[]>([]);
  const [quotes, setQuotes] = useState<SupplierQuote[]>([]);
  const [allocations, setAllocations] = useState<SavedAllocationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create product form
  const [showNewForm, setShowNewForm] = useState(location.pathname.endsWith('/new'));
  const [pName, setPName] = useState('');
  const [pNameHi, setPNameHi] = useState('');
  const [pCategory, setPCategory] = useState<CraftCategory>('brass');
  const [pTypes, setPTypes] = useState<ProductClassification[]>(['regional']);
  const [pDistrict, setPDistrict] = useState(ALL_DISTRICTS[0] || 'Moradabad');
  const [pPrice, setPPrice] = useState('450');
  const [pMoq, setPMoq] = useState('10');
  const [pMaxQty, setPMaxQty] = useState('');
  const [pReady, setPReady] = useState('50');
  const [pMonthly, setPMonthly] = useState('200');
  const [pLeadDays, setPLeadDays] = useState('12');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pPhotoPreview, setPPhotoPreview] = useState<string | null>(null);
  const [pPhotoBlob, setPPhotoBlob] = useState<{ blob: Blob; mimeType: string } | null>(null);
  const [pPhotoError, setPPhotoError] = useState<string | null>(null);
  const [pStory, setPStory] = useState('');
  const [pCustom, setPCustom] = useState('');

  // Capacity inline edits
  const [capEdits, setCapEdits] = useState<Record<string, { ready: string; monthly: string; leadDays: string }>>({});

  // RFQ quote modal state
  const [quotingRfq, setQuotingRfq] = useState<RfqInvitation | null>(null);
  const [qQty, setQQty] = useState('');
  const [qPrice, setQPrice] = useState('');
  const [qShipping, setQShipping] = useState('');
  const [qLeadDays, setQLeadDays] = useState('14');
  const [qMoq, setQMoq] = useState('10');
  const [qValidUntil, setQValidUntil] = useState(defaultValidUntil());
  const [qProductId, setQProductId] = useState('');
  const [qNotes, setQNotes] = useState('');

  // Tracking ref inputs per allocation
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>({});

  // Quote revision state
  const [revisingQuote, setRevisingQuote] = useState<SupplierQuote | null>(null);
  const [revQty, setRevQty] = useState('');
  const [revPrice, setRevPrice] = useState('');
  const [revLeadDays, setRevLeadDays] = useState('14');
  const [revMoq, setRevMoq] = useState('1');
  const [revValidUntil, setRevValidUntil] = useState(defaultValidUntil());
  const [revNotes, setRevNotes] = useState('');

  // GI Claim form
  const [giProductId, setGiProductId] = useState('');
  const [giName, setGiName] = useState('');
  const [giRegRef, setGiRegRef] = useState('');
  const [giProprietor, setGiProprietor] = useState('');
  const [giAuthRef, setGiAuthRef] = useState('');
  const [giSources, setGiSources] = useState('');
  const [giNotes, setGiNotes] = useState('');

  // Workshop Posts form state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postType, setPostType] = useState<BusinessPostType>('workshop_update');
  const [postCategory, setPostCategory] = useState<CraftCategory>('brass');
  const [postImageUrl, setPostImageUrl] = useState('');
  const [postStatus, setPostStatus] = useState<BusinessPostStatus>('published');

  const isProducerUser =
    hasProducerAccess || hasProducerCapability(profile?.capabilities, profile?.role) || userBusinesses.length > 0;

  useEffect(() => {
    setTab(initialTabFromPath(location.pathname));
    if (location.pathname.endsWith('/new')) {
      setShowNewForm(true);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (activeBusiness?.district) {
      setPDistrict(activeBusiness.district);
    }
      if (activeBusiness?.categories?.[0]) {
        setPCategory(activeBusiness.categories[0]);
        setPostCategory(activeBusiness.categories[0]);
      }
    }, [activeBusiness?.businessId, activeBusiness?.district, activeBusiness?.categories]);

  const loadData = useCallback(async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const [prods, posts, inbox, myQuotes, myAllocs] = await Promise.all([
        fetchProductsByOwner(firebaseUser.uid).catch(() => []),
        fetchPostsByOwner(firebaseUser.uid).catch(() => []),
        fetchSupplierRfqInbox(firebaseUser.uid).catch(() => []),
        fetchSupplierQuotes(firebaseUser.uid).catch(() => []),
        fetchSupplierAllocations(firebaseUser.uid).catch(() => []),
      ]);
      setMyProducts(prods);
      setMyPosts(posts);
      setRfqs(inbox);
      setQuotes(myQuotes);
      setAllocations(myAllocs);

      const edits: Record<string, { ready: string; monthly: string; leadDays: string }> = {};
      for (const p of prods) {
        edits[p.id] = {
          ready: String(p.readyStock ?? p.available ?? 0),
          monthly: String(p.monthlyProductionCapacity ?? 0),
          leadDays: String(p.leadDays ?? 14),
        };
      }
      setCapEdits(edits);
    } catch (err) {
      setErrorMsg(formatWriteErrorMessage(err, lang));
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, lang]);

  useEffect(() => {
    if (authReady) {
      void loadData();
    }
  }, [authReady, loadData]);

  const toggleProductType = (tVal: ProductClassification) => {
    setPTypes((prev) =>
      prev.includes(tVal)
        ? prev.length > 1
          ? prev.filter((item) => item !== tVal)
          : prev
        : [...prev, tVal],
    );
  };

  const handlePickProductPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPPhotoError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPPhotoError(
        lang === 'hi'
          ? 'कृपया JPEG, PNG या WebP फ़ोटो चुनें।'
          : 'Please choose a JPEG, PNG, or WebP photo.',
      );
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      const converted = await dataUrlToUploadBlob(compressed.previewDataUrl);
      if (converted.blob.size > 5 * 1024 * 1024) {
        setPPhotoError(
          lang === 'hi' ? 'फ़ोटो का आकार 5 MB से कम होना चाहिए।' : 'Photo must be under 5 MB.',
        );
        return;
      }
      setPPhotoPreview(compressed.previewDataUrl);
      setPPhotoBlob(converted);
    } catch (err) {
      setPPhotoError(formatWriteErrorMessage(err, lang));
    }
  };

  const handleCreateProduct = async (event: FormEvent, status: 'draft' | 'pending') => {
    event.preventDefault();
    if (!firebaseUser || !activeBusiness) return;
    if (pName.trim().length < 3) {
      setErrorMsg(lang === 'hi' ? 'कृपया उत्पाद का नाम लिखें।' : 'Please enter a product name.');
      return;
    }
    setBusyId('create-product');
    setErrorMsg(null);
    setNotice(null);
    try {
      let resolvedImageUrl = pImageUrl.trim();
      let storageWarning = '';
      if (pPhotoBlob) {
        try {
          resolvedImageUrl = await uploadBusinessProductImage({
            businessId: activeBusiness.businessId,
            file: pPhotoBlob.blob,
            mimeType: pPhotoBlob.mimeType,
            lang,
          });
        } catch (uploadErr) {
          storageWarning = formatWriteErrorMessage(uploadErr, lang);
          setPPhotoError(storageWarning);
        }
      }

      await createLiveProduct({
        ownerUid: firebaseUser.uid,
        businessId: activeBusiness.businessId,
        supplierRole: activeBusiness.supplierRole,
        name: pName,
        nameHi: pNameHi || pName,
        category: pCategory,
        productTypes: pTypes,
        district: pDistrict,
        state: activeBusiness.state || 'Uttar Pradesh',
        priceInr: Number(pPrice) || 100,
        minimumOrderQuantity: Number(pMoq) || 1,
        maximumOrderQuantity: pMaxQty ? Number(pMaxQty) : undefined,
        readyStock: Number(pReady) || 0,
        monthlyProductionCapacity: Number(pMonthly) || 0,
        leadDays: Number(pLeadDays) || 14,
        imageUrl: resolvedImageUrl,
        story: pStory || `Handcrafted ${pName} from ${pDistrict}, Uttar Pradesh.`,
        customisationOptions: pCustom,
        listingStatus: status,
      });
      setPName('');
      setPNameHi('');
      setPStory('');
      setPCustom('');
      setPImageUrl('');
      setPPhotoPreview(null);
      setPPhotoBlob(null);
      setShowNewForm(false);
      setNotice(
        storageWarning
          ? lang === 'hi'
            ? `उत्पाद ${status === 'pending' ? 'समीक्षा के लिए' : 'ड्राफ्ट के रूप में'} सहेजा गया, लेकिन फ़ोटो अपलोड नहीं हो सका।`
            : `Product saved as ${status}, but photo upload failed (${storageWarning}).`
          : status === 'pending'
            ? lang === 'hi'
              ? 'उत्पाद समीक्षा के लिए भेजा गया।'
              : 'Product submitted for review.'
            : lang === 'hi'
              ? 'उत्पाद ड्राफ्ट के रूप में सहेजा गया।'
              : 'Product saved as draft.',
      );
      await loadData();
      await refreshCatalog();
    } catch (err) {
      setErrorMsg(formatWriteErrorMessage(err, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleImportLegacyDrafts = async () => {
    if (!firebaseUser || !activeBusiness || legacyLocalDrafts.products.length === 0) return;
    setBusyId('import-legacy');
    setErrorMsg(null);
    setNotice(null);
    try {
      let imported = 0;
      for (const draft of legacyLocalDrafts.products) {
        await createLiveProduct({
          ownerUid: firebaseUser.uid,
          businessId: activeBusiness.businessId,
          supplierRole: activeBusiness.supplierRole,
          name: draft.name,
          nameHi: draft.nameHi || draft.name,
          category: draft.category,
          productTypes: draft.isGiLogo ? ['gi'] : ['regional'],
          district: draft.district || activeBusiness.district,
          state: 'Uttar Pradesh',
          priceInr: draft.priceInr || 100,
          minimumOrderQuantity: draft.minimumOrderQuantity || 1,
          readyStock: draft.available || 0,
          monthlyProductionCapacity: 0,
          leadDays: draft.leadDays || 14,
          imageUrl: draft.imageUrl?.startsWith('http') ? draft.imageUrl : '',
          story: draft.story || `Imported draft from ${draft.district}`,
          listingStatus: 'draft',
        });
        imported += 1;
      }
      clearLegacyLocalDrafts();
      setNotice(
        lang === 'hi'
          ? `${imported} पुराने लोकल ड्राफ्ट Firestore में 'ड्राफ्ट' के रूप में इम्पोर्ट हो गए।`
          : `Imported ${imported} legacy browser drafts into Firestore as private drafts (not auto-published).`,
      );
      await loadData();
    } catch (err) {
      setErrorMsg(formatWriteErrorMessage(err, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCapacity = async (productId: string) => {
    const edit = capEdits[productId];
    if (!edit) return;
    setBusyId(productId);
    setErrorMsg(null);
    setNotice(null);
    try {
      const atp = await updateLiveProductCapacity(productId, {
        readyStock: Number(edit.ready) || 0,
        monthlyProductionCapacity: Number(edit.monthly) || 0,
        leadDays: Number(edit.leadDays) || 14,
      });
      setNotice(
        lang === 'hi'
          ? `क्षमता अपडेट हो गई। उपलब्ध (ATP): ${atp} नग।`
          : `Capacity updated. Available-to-promise (ATP): ${atp} pcs.`,
      );
      await loadData();
    } catch (err) {
      setErrorMsg(formatWriteErrorMessage(err, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleListingStatus = async (productId: string, nextStatus: 'draft' | 'pending' | 'paused' | 'archived') => {
    setBusyId(productId);
    setErrorMsg(null);
    try {
      await updateLiveProductListing(productId, { listingStatus: nextStatus });
      setNotice(lang === 'hi' ? `स्थिति बदली गई: ${nextStatus}` : `Listing status updated to ${nextStatus}.`);
      await loadData();
      await refreshCatalog();
    } catch (err) {
      setErrorMsg(formatWriteErrorMessage(err, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenQuote = async (rfq: RfqInvitation) => {
    setQuotingRfq(rfq);
    setQQty(String(rfq.quantityRequested));
    setQPrice('');
    setQShipping('');
    setQLeadDays('14');
    setQMoq('10');
    setQValidUntil(defaultValidUntil());
    setQProductId('');
    setQNotes('');
    if (rfq.status === 'invited') {
      await updateRfqStatus(rfq.id, 'viewed').catch(() => {});
      setRfqs((prev) => prev.map((r) => (r.id === rfq.id ? { ...r, status: 'viewed' } : r)));
    }
  };

  const handleSubmitQuote = async (event: FormEvent) => {
    event.preventDefault();
    if (!firebaseUser || !activeBusiness || !quotingRfq) return;
    if (!Number(qPrice) || Number(qPrice) <= 0) {
      setErrorMsg(lang === 'hi' ? 'कृपया सही इकाई मूल्य (₹) दर्ज करें।' : 'Please enter a valid unit price in ₹.');
      return;
    }
    setBusyId(`quote-${quotingRfq.id}`);
    setErrorMsg(null);
    try {
      const linkedProd = myProducts.find((p) => p.id === qProductId);
      await submitSupplierQuote({
        requirementId: quotingRfq.requirementId,
        buyerUid: quotingRfq.buyerUid,
        businessId: activeBusiness.businessId,
        businessName: activeBusiness.displayName,
        submittedByUid: firebaseUser.uid,
        productId: linkedProd?.id,
        productName: linkedProd?.name,
        quantityOffered: Number(qQty) || quotingRfq.quantityRequested,
        unitPriceInr: Number(qPrice),
        shippingEstimateInr: qShipping ? Number(qShipping) : undefined,
        leadDays: Number(qLeadDays) || 14,
        moq: Number(qMoq) || 1,
        validUntil: qValidUntil,
        notes: qNotes,
        invitationId: quotingRfq.id,
      });
      setQuotingRfq(null);
      setNotice(lang === 'hi' ? 'कोटेशन खरीदार को भेज दिया गया।' : 'Quote submitted to the buyer.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit quote.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondAllocation = async (alloc: SavedAllocationSummary, decision: 'accepted' | 'declined') => {
    setBusyId(alloc.id);
    setErrorMsg(null);
    try {
      await respondToAllocationAtomic({
        allocation: alloc,
        decision,
        trackingRef: trackingInputs[alloc.id],
      });
      setNotice(
        decision === 'accepted'
          ? lang === 'hi'
            ? 'ऑर्डर आवंटन स्वीकार किया गया।'
            : 'Allocation accepted and capacity moved to committed.'
          : lang === 'hi'
            ? 'आवंटन अस्वीकार किया गया और क्षमता मुक्त हो गई।'
            : 'Allocation declined and reserved capacity released.',
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update allocation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAllocationMilestone = async (
    alloc: SavedAllocationSummary,
    nextStatus: AllocationStatus,
  ) => {
    setBusyId(alloc.id);
    setErrorMsg(null);
    try {
      await updateAllocationStatusAtomic({
        allocation: alloc,
        nextStatus,
        actorRole: 'supplier',
        trackingRef: trackingInputs[alloc.id],
      });
      setNotice(
        lang === 'hi'
          ? `आवंटन स्थिति अपडेट हुई: ${nextStatus.replace(/_/g, ' ')}`
          : `Allocation updated to ${nextStatus.replace(/_/g, ' ')}.`,
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update allocation milestone.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenReviseQuote = (q: SupplierQuote) => {
    setRevisingQuote(q);
    setRevQty(String(q.quantityOffered));
    setRevPrice(String(q.unitPriceInr));
    setRevLeadDays(String(q.leadDays));
    setRevMoq(String(q.moq));
    setRevValidUntil(q.validUntil || defaultValidUntil());
    setRevNotes(q.notes || '');
  };

  const handleSaveQuoteRevision = async (event: FormEvent) => {
    event.preventDefault();
    if (!firebaseUser || !revisingQuote) return;
    setBusyId(revisingQuote.id);
    setErrorMsg(null);
    try {
      await reviseSupplierQuote({
        quote: revisingQuote,
        actorUid: firebaseUser.uid,
        quantityOffered: Number(revQty) || revisingQuote.quantityOffered,
        unitPriceInr: Number(revPrice) || revisingQuote.unitPriceInr,
        leadDays: Number(revLeadDays) || revisingQuote.leadDays,
        moq: Number(revMoq) || revisingQuote.moq,
        validUntil: revValidUntil,
        notes: revNotes,
      });
      setRevisingQuote(null);
      setNotice(lang === 'hi' ? 'संशोधित कोटेशन भेजा गया।' : 'Quote revision sent to buyer.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not revise quote.');
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdrawQuote = async (q: SupplierQuote) => {
    if (!firebaseUser) return;
    setBusyId(q.id);
    setErrorMsg(null);
    try {
      await withdrawSupplierQuote({
        quote: q,
        actorUid: firebaseUser.uid,
      });
      setNotice(lang === 'hi' ? 'कोटेशन वापस लिया गया।' : 'Quote withdrawn.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not withdraw quote.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitGiClaim = async (event: FormEvent) => {
    event.preventDefault();
    if (!firebaseUser || !activeBusiness) return;
    if (!giName.trim() || !giRegRef.trim()) {
      setErrorMsg(lang === 'hi' ? 'GI नाम और पंजीकरण संदर्भ आवश्यक हैं।' : 'GI name and registration reference are required.');
      return;
    }
    setBusyId('gi-claim');
    setErrorMsg(null);
    try {
      await submitGiClaim({
        businessId: activeBusiness.businessId,
        ownerUid: firebaseUser.uid,
        productId: giProductId || undefined,
        giName,
        registrationReference: giRegRef,
        registeredProprietor: giProprietor || activeBusiness.displayName,
        authorisedUserRef: giAuthRef,
        sourceUrls: giSources
          .split(/\n|,/)
          .map((s) => s.trim())
          .filter(Boolean),
        evidenceNotes: giNotes,
      });
      setGiName('');
      setGiRegRef('');
      setGiProprietor('');
      setGiAuthRef('');
      setGiSources('');
      setGiNotes('');
      setNotice(
        lang === 'hi'
          ? 'GI दावा समीक्षा के लिए जमा हुआ (समीक्षा से पहले सत्यापित नहीं दिखाया जाएगा)।'
          : 'GI claim submitted for review. It will remain unverified until reviewed.',
      );
    } catch (err) {
      setErrorMsg(formatWriteErrorMessage(err, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleEnableProducerRole = async () => {
    if (!firebaseUser) return;
    setBusyId('switch-producer');
    setErrorMsg(null);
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
      setNotice(
        lang === 'hi'
          ? 'उत्पादक / विक्रेता क्षमता जोड़ दी गई है। अब अपना व्यवसाय पंजीकृत करें।'
          : 'Producer capability enabled. Complete business registration to publish live listings and posts.',
      );
    } catch (err) {
      setErrorMsg(formatWriteErrorMessage(err, lang));
    } finally {
      setBusyId(null);
    }
  };

  const resetPostForm = () => {
    setEditingPostId(null);
    setPostTitle('');
    setPostBody('');
    setPostType('workshop_update');
    setPostImageUrl('');
    setPostStatus('published');
  };

  const handleSavePost = async (event: FormEvent) => {
    event.preventDefault();
    if (!firebaseUser || !activeBusiness) return;
    if (!canManageBusinessResource(firebaseUser.uid, activeBusiness.ownerUid, isAdmin)) {
      setErrorMsg(lang === 'hi' ? 'केवल व्यवसाय स्वामी ही पोस्ट बना या संपादित कर सकते हैं।' : 'Only the business owner can publish or edit posts.');
      return;
    }
    if (postTitle.trim().length < 2 || postBody.trim().length < 2) {
      setErrorMsg(lang === 'hi' ? 'शीर्षक और विवरण दोनों आवश्यक हैं।' : 'Please enter both a title and post message.');
      return;
    }
    setBusyId('save-post');
    setErrorMsg(null);
    setNotice(null);
    try {
      if (editingPostId) {
        await updateBusinessPost(editingPostId, {
          title: postTitle,
          body: postBody,
          postType,
          category: postCategory,
          imageUrl: postImageUrl,
          status: postStatus,
        });
        setNotice(lang === 'hi' ? 'कार्यशाला पोस्ट अपडेट हो गई।' : 'Workshop post updated.');
      } else {
        await createBusinessPost({
          businessId: activeBusiness.businessId,
          ownerUid: firebaseUser.uid,
          businessName: activeBusiness.displayName,
          district: activeBusiness.district,
          postType,
          title: postTitle,
          body: postBody,
          category: postCategory,
          imageUrl: postImageUrl,
          status: postStatus,
        });
        setNotice(
          postStatus === 'published'
            ? lang === 'hi'
              ? 'पोस्ट सार्वजनिक फ़ीड और प्रोफ़ाइल पर प्रकाशित हो गई।'
              : 'Post published to your business profile and buyer feed.'
            : lang === 'hi'
              ? 'पोस्ट ड्राफ्ट के रूप में सहेजी गई।'
              : 'Post saved as draft.',
        );
      }
      resetPostForm();
      await loadData();
    } catch (err) {
      setErrorMsg(formatWriteErrorMessage(err, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePostPublish = async (post: BusinessPost) => {
    if (!firebaseUser || !canManageBusinessResource(firebaseUser.uid, post.ownerUid, isAdmin)) return;
    setBusyId(post.id);
    setErrorMsg(null);
    try {
      const nextStatus: BusinessPostStatus = post.status === 'published' ? 'draft' : 'published';
      await updateBusinessPost(post.id, { status: nextStatus });
      setNotice(
        nextStatus === 'published'
          ? (lang === 'hi' ? 'पोस्ट प्रकाशित हो गई।' : 'Post published.')
          : (lang === 'hi' ? 'पोस्ट ड्राफ्ट में वापस भेजी गई।' : 'Post moved back to draft.'),
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update post status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePost = async (post: BusinessPost) => {
    if (!firebaseUser || !canManageBusinessResource(firebaseUser.uid, post.ownerUid, isAdmin)) return;
    setBusyId(post.id);
    setErrorMsg(null);
    try {
      await deleteBusinessPost(post.id);
      if (editingPostId === post.id) resetPostForm();
      setNotice(lang === 'hi' ? 'पोस्ट हटा दी गई।' : 'Workshop post deleted.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete post.');
    } finally {
      setBusyId(null);
    }
  };

  if (!authReady || loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-4 animate-pulse" aria-busy="true">
        <div className="h-9 w-64 bg-[#ECE4D6]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 bg-[#FAF7F1] border border-[#DDD2C0]" />
          ))}
        </div>
        <div className="h-64 bg-[#FAF7F1] border border-[#DDD2C0]" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 pt-10">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-8 space-y-4">
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'व्यवसाय / विक्रेता डैशबोर्ड' : 'Business & Seller Dashboard'}
          </h1>
          <p className="text-sm text-[#635A50] leading-relaxed">
            {lang === 'hi'
              ? 'लाइव उत्पाद जोड़ने, क्षमता अपडेट करने और थोक RFQ कोटेशन भेजने के लिए कृपया साइन इन करें।'
              : 'Sign in to manage your business profile, publish live products, update inventory capacity, and respond to bulk RFQs.'}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login/producer"
              className="min-h-[48px] px-6 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] font-semibold inline-flex items-center gap-2 rounded-sm"
            >
              <span>{lang === 'hi' ? 'निर्माता / विक्रेता साइन इन' : 'Producer Sign in'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/login/buyer"
              className="min-h-[48px] px-5 border border-[#DDD2C0] hover:border-[#1E2852] text-[#1F1B18] font-medium inline-flex items-center gap-2 rounded-sm"
            >
              <span>{lang === 'hi' ? 'खरीदार साइन इन' : 'Buyer Sign in'}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!activeBusiness) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-10 space-y-4">
        {!isProducerUser && (
          <div className="bg-[#FAF7F1] border border-[#9A7434] p-4 sm:p-5 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9A7434]">
              {lang === 'hi' ? 'भूमिका सूचना · केवल खरीदार खाता' : 'Role Guard · Buyer Account'}
            </p>
            <p className="text-sm text-[#1F1B18] leading-relaxed">
              {lang === 'hi'
                ? 'आपका खाता अभी केवल खरीदार मोड में है। उत्पाद जोड़ने या कार्यशाला पोस्ट करने के लिए उत्पादक मोड सक्षम करें और व्यवसाय पंजीकृत करें।'
                : 'Your account is currently set up for buying only. Enable producer capability and register a business to manage listings, capacity, RFQs, and workshop posts.'}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={busyId === 'switch-producer'}
                onClick={() => void handleEnableProducerRole()}
                className="min-h-[44px] px-4 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-60"
              >
                {busyId === 'switch-producer'
                  ? (lang === 'hi' ? 'सक्षम हो रहा है…' : 'Switching…')
                  : (lang === 'hi' ? 'उत्पादक मोड सक्षम करें' : 'Switch to Producer Mode')}
              </button>
              <Link
                to="/buyer/dashboard"
                className="min-h-[44px] px-4 border border-[#DDD2C0] text-xs font-medium text-[#1F1B18] inline-flex items-center rounded-sm"
              >
                {lang === 'hi' ? 'खरीदार डैशबोर्ड पर जाएँ' : 'Go to Buyer Dashboard'}
              </Link>
            </div>
          </div>
        )}

        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#9E4B32]">
            <Building2 className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? 'व्यवसाय पंजीकरण' : 'Business Onboarding'}</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'अपना व्यवसाय प्रोफ़ाइल बनाएं' : 'Register your craft business'}
          </h1>
          <p className="text-sm text-[#635A50] leading-relaxed">
            {lang === 'hi'
              ? 'लाइव उत्पाद, क्षमता, कार्यशाला पोस्ट और RFQ इनबॉक्स खोलने के लिए पहले 6-चरणीय व्यवसाय प्रोफ़ाइल पूरा करें। कारीगर, निर्माता, थोक व्यापारी, वितरक, खुदरा विक्रेता या सहकारी समिति — सभी शामिल हैं।'
              : 'Complete the guided 6-step business onboarding to unlock live product listings, workshop updates, inventory ATP tracking, and bulk RFQ quotations. Open to artisans, manufacturers, wholesalers, distributors, retailers, cooperatives, and exporters.'}
          </p>
          {errorMsg && <StatusText tone="error" label={errorMsg} />}
          {notice && <StatusText tone="success" label={notice} />}
          <div className="flex flex-wrap gap-3">
            <Link
              to="/business/register"
              className="min-h-[48px] px-6 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] font-semibold inline-flex items-center gap-2 rounded-sm"
            >
              <span>{lang === 'hi' ? 'व्यवसाय पंजीकृत करें' : 'Start Business Registration'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/buyer/dashboard"
              className="min-h-[48px] px-5 border border-[#DDD2C0] hover:border-[#1E2852] text-[#1F1B18] font-medium inline-flex items-center gap-2 rounded-sm"
            >
              <span>{lang === 'hi' ? 'खरीदार डैशबोर्ड' : 'Buyer Dashboard'}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const scopedProducts = myProducts.filter((p) => p.businessId === activeBusiness.businessId);
  const scopedPosts = myPosts.filter((p) => p.businessId === activeBusiness.businessId);
  const scopedQuotes = quotes.filter((q) => !q.businessId || q.businessId === activeBusiness.businessId);
  const activeCount = scopedProducts.filter((p) => p.listingStatus === 'active').length;
  const openRfqsCount = rfqs.filter((r) => r.status === 'invited' || r.status === 'viewed').length;
  const pendingAllocCount = allocations.filter((a) => a.status === 'pending').length;
  const publishedPostsCount = scopedPosts.filter((p) => p.status === 'published').length;

  const tabs: Array<{ id: SellerTab; label: string; icon: typeof Package; count?: number }> = [
    { id: 'overview', label: lang === 'hi' ? 'सारांश' : 'Overview', icon: TrendingUp },
    { id: 'products', label: lang === 'hi' ? 'उत्पाद' : 'Products', icon: Package, count: scopedProducts.length },
    { id: 'posts', label: lang === 'hi' ? 'कार्यशाला पोस्ट' : 'Workshop Posts', icon: Newspaper, count: scopedPosts.length },
    { id: 'capacity', label: lang === 'hi' ? 'क्षमता / ATP' : 'Capacity', icon: RefreshCw },
    { id: 'rfqs', label: lang === 'hi' ? 'RFQ इनबॉक्स' : 'RFQ Inbox', icon: Inbox, count: openRfqsCount },
    { id: 'quotes', label: lang === 'hi' ? 'मेरे कोटेशन' : 'Quotes', icon: Send, count: scopedQuotes.length },
    { id: 'allocations', label: lang === 'hi' ? 'ऑर्डर आवंटन' : 'Awards', icon: CheckCircle2, count: pendingAllocCount },
    { id: 'gi', label: lang === 'hi' ? 'GI दावे' : 'GI Claims', icon: Award },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#DDD2C0] pb-5">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
            {lang === 'hi' ? 'विक्रेता कार्यक्षेत्र' : 'Seller Workspace'} · {activeBusiness.businessType.replace(/_/g, ' ')}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18] truncate">
            {activeBusiness.displayName}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#635A50]">
            <span>{getDistrictLabel(activeBusiness.district, lang, DISTRICT_HINDI_MAP)}, {activeBusiness.state}</span>
            <span className="font-semibold text-[#1E2852]">
              {lang === 'hi' ? 'प्रोफ़ाइल स्थिति:' : 'Status:'} {activeBusiness.profileStatus.replace(/_/g, ' ')}
            </span>
          </div>
          {userBusinesses.length > 1 && (
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <label htmlFor="seller-business-switcher" className="text-xs font-semibold text-[#1F1B18]">
                {lang === 'hi' ? 'सक्रिय व्यवसाय:' : 'Active business:'}
              </label>
              <select
                id="seller-business-switcher"
                value={activeBusinessId ?? activeBusiness.businessId}
                onChange={(e) => setActiveBusinessId(e.target.value)}
                className="min-h-[38px] px-2.5 border border-[#DDD2C0] bg-[#FAF7F1] text-xs font-medium text-[#1F1B18] rounded-sm"
              >
                {userBusinesses.map((biz) => (
                  <option key={biz.businessId} value={biz.businessId}>
                    {biz.displayName} ({getDistrictLabel(biz.district, lang, DISTRICT_HINDI_MAP)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            to={`/business/${activeBusiness.businessId}`}
            className="min-h-[44px] px-4 border border-[#DDD2C0] hover:border-[#1E2852] bg-[#FAF7F1] text-sm font-medium text-[#1F1B18] inline-flex items-center rounded-sm"
          >
            {lang === 'hi' ? 'सार्वजनिक प्रोफ़ाइल देखें' : 'View Storefront'}
          </Link>
          <button
            type="button"
            onClick={() => {
              setTab('products');
              setShowNewForm(true);
            }}
            className="min-h-[44px] px-4 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-semibold inline-flex items-center gap-1.5 rounded-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? 'नया उत्पाद जोड़ें' : 'Add Product'}</span>
          </button>
        </div>
      </div>

      {/* Explicit Legacy LocalStorage Drafts Migration Banner */}
      {legacyLocalDrafts.products.length > 0 && (
        <div className="bg-[#FAF7F1] border border-[#9A7434] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5 text-sm">
            <p className="font-semibold text-[#1F1B18] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#9A7434] shrink-0" aria-hidden="true" />
              <span>
                {lang === 'hi'
                  ? `इस ब्राउज़र में ${legacyLocalDrafts.products.length} पुराने लोकल उत्पाद ड्राफ्ट मिले`
                  : `${legacyLocalDrafts.products.length} legacy browser drafts detected`}
              </span>
            </p>
            <p className="text-xs text-[#635A50]">
              {lang === 'hi'
                ? 'ये सार्वजनिक कैटलॉग में नहीं दिखते। इन्हें अपने Firestore खाते में निजी ड्राफ्ट के रूप में इम्पोर्ट करें या हटाएँ।'
                : 'Legacy localStorage drafts are not shared publicly. Import them into Firestore as private drafts (never auto-published) or discard them.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              disabled={busyId === 'import-legacy'}
              onClick={() => void handleImportLegacyDrafts()}
              className="min-h-[44px] px-4 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-60"
            >
              {busyId === 'import-legacy'
                ? (lang === 'hi' ? 'इम्पोर्ट हो रहा है…' : 'Importing…')
                : (lang === 'hi' ? 'ड्राफ्ट के रूप में इम्पोर्ट करें' : 'Import as Drafts')}
            </button>
            <button
              type="button"
              onClick={clearLegacyLocalDrafts}
              className="min-h-[44px] px-3 border border-[#DDD2C0] text-xs font-medium text-[#635A50] hover:text-[#9E2F26] inline-flex items-center gap-1 rounded-sm cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'hi' ? 'हटाएँ' : 'Discard'}</span>
            </button>
          </div>
        </div>
      )}

      {errorMsg && <StatusText tone="error" label={errorMsg} />}
      {notice && <StatusText tone="success" label={notice} />}

      {/* Tab Strip */}
      <div className="flex gap-1 overflow-x-auto border-b border-[#DDD2C0] pb-px -mx-4 px-4 sm:mx-0 sm:px-0">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] px-3.5 text-sm font-medium whitespace-nowrap inline-flex items-center gap-2 border-b-2 cursor-pointer transition-colors ${
                active
                  ? 'border-[#1E2852] text-[#1E2852] font-semibold'
                  : 'border-transparent text-[#635A50] hover:text-[#1F1B18]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="text-[11px] tabular-nums text-[#9E4B32] font-semibold">({item.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Overview */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: lang === 'hi' ? 'सक्रिय उत्पाद' : 'Active Live Products', value: activeCount },
              { label: lang === 'hi' ? 'प्रकाशित पोस्ट' : 'Published Posts', value: publishedPostsCount },
              { label: lang === 'hi' ? 'खुले RFQ' : 'Open RFQ Invitations', value: openRfqsCount },
              { label: lang === 'hi' ? 'भेजे गए कोटेशन' : 'Submitted Quotes', value: scopedQuotes.length },
              { label: lang === 'hi' ? 'लंबित ऑर्डर आवंटन' : 'Pending Awards', value: pendingAllocCount },
            ].map((stat) => (
              <div key={stat.label} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-1">
                <p className="text-xs text-[#635A50]">{stat.label}</p>
                <p className="font-display text-3xl font-semibold text-[#1F1B18] tabular-nums">{stat.value}</p>
              </div>
            ))}
          </div>

          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-[#1F1B18] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#1E2852]" aria-hidden="true" />
                <span>{lang === 'hi' ? 'सत्यापन स्थिति' : 'Verification Scope Status'}</span>
              </h2>
              <button
                type="button"
                onClick={() => void refreshBusinesses()}
                className="min-h-[40px] px-3 border border-[#DDD2C0] text-xs font-medium text-[#1E2852] rounded-sm cursor-pointer"
              >
                {lang === 'hi' ? 'रिफ़्रेश करें' : 'Refresh'}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              {[
                { label: lang === 'hi' ? 'पहचान' : 'Identity', ok: activeBusiness.publicVerificationSummary.identityVerified },
                { label: lang === 'hi' ? 'व्यवसाय' : 'Business', ok: activeBusiness.publicVerificationSummary.businessVerified },
                { label: lang === 'hi' ? 'उत्पादक' : 'Producer', ok: activeBusiness.publicVerificationSummary.producerVerified },
                { label: lang === 'hi' ? 'GI रिकॉर्ड' : 'GI Record', ok: activeBusiness.publicVerificationSummary.giRecordChecked },
                { label: lang === 'hi' ? 'अधिकृत उपयोगकर्ता' : 'Authorised User', ok: activeBusiness.publicVerificationSummary.authorisedUserChecked },
              ].map((badge) => (
                <div key={badge.label} className="border border-[#DDD2C0] bg-[#F6F1E7] p-3">
                  <p className="text-[#635A50]">{badge.label}</p>
                  <p className={`mt-1 font-semibold ${badge.ok ? 'text-[#2D6A4F]' : 'text-[#9E4B32]'}`}>
                    {badge.ok
                      ? (lang === 'hi' ? 'सत्यापित' : 'Verified')
                      : (lang === 'hi' ? 'लंबित / असत्यापित' : 'Not yet verified')}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#635A50]">
              {lang === 'hi'
                ? 'सत्यापन एडमिन समीक्षा के बाद ही अपडेट होता है। प्रोफ़ाइल संपादित करने के लिए व्यवसाय पंजीकरण खोलें।'
                : 'Verification flags are updated exclusively by platform review. Never self-assigned. You can edit your profile via business registration.'}
            </p>
            <div className="flex flex-wrap gap-4 pt-1">
              <Link
                to={`/business/${activeBusiness.businessId}`}
                className="text-sm font-semibold text-[#1E2852] hover:underline inline-flex items-center gap-1"
              >
                <span>{lang === 'hi' ? 'सार्वजनिक व्यवसाय प्रोफ़ाइल खोलें' : 'Open Business Profile'}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link to="/business/register" className="text-sm font-semibold text-[#1E2852] hover:underline">
                {lang === 'hi' ? 'प्रोफ़ाइल संपादित करें' : 'Edit Business Profile'} →
              </Link>
              <button
                type="button"
                onClick={() => setTab('posts')}
                className="text-sm font-semibold text-[#9A7434] hover:underline cursor-pointer"
              >
                {lang === 'hi' ? 'कार्यशाला पोस्ट लिखें' : 'Write Workshop Update'} →
              </button>
              <Link to="/producer" className="text-sm font-semibold text-[#9E4B32] hover:underline">
                {lang === 'hi' ? 'आवाज़ व फ़ोटो से ड्राफ्ट बनाएं' : 'Voice + Photo Listing Studio'} →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Products Tab */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'मेरे लाइव उत्पाद' : 'My Live Product Listings'}
            </h2>
            <button
              type="button"
              onClick={() => setShowNewForm((prev) => !prev)}
              className="min-h-[44px] px-4 border border-[#1E2852] text-[#1E2852] text-sm font-semibold rounded-sm cursor-pointer"
            >
              {showNewForm
                ? (lang === 'hi' ? 'फ़ॉर्म बंद करें' : 'Hide Form')
                : (lang === 'hi' ? '+ उत्पाद जोड़ें' : '+ New Listing')}
            </button>
          </div>

          {showNewForm && (
            <form
              onSubmit={(e) => void handleCreateProduct(e, 'pending')}
              className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-6 space-y-4"
            >
              <h3 className="font-display text-xl font-semibold text-[#1F1B18]">
                {lang === 'hi' ? 'नया उत्पाद सूचीबद्ध करें' : 'Create Live Firestore Product'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                    {lang === 'hi' ? 'उत्पाद नाम (English) *' : 'Product Name (English) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="e.g., Hand-Etched Brass Urli Bowl"
                    className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                    {lang === 'hi' ? 'उत्पाद नाम (हिंदी)' : 'Product Name (Hindi)'}
                  </label>
                  <input
                    type="text"
                    value={pNameHi}
                    onChange={(e) => setPNameHi(e.target.value)}
                    placeholder="जैसे, हस्त-नक्काशीदार पीतल उरली"
                    className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                    {lang === 'hi' ? 'श्रेणी' : 'Category'}
                  </label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value as CraftCategory)}
                    className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {getCategoryLabel(c, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                    {lang === 'hi' ? 'UP जिला' : 'UP District'}
                  </label>
                  <select
                    value={pDistrict}
                    onChange={(e) => setPDistrict(e.target.value)}
                    className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                  >
                    {ALL_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {getDistrictLabel(d, lang, DISTRICT_HINDI_MAP)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#1F1B18] mb-1.5">
                  {lang === 'hi' ? 'वर्गीकरण (अलग लेबल)' : 'Classification (GI claim needs admin review)'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {PRODUCT_CLASSIFICATIONS.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => toggleProductType(cls)}
                      aria-pressed={pTypes.includes(cls)}
                      className={`min-h-[40px] px-3 text-xs font-medium uppercase border cursor-pointer ${
                        pTypes.includes(cls)
                          ? 'bg-[#1E2852] text-[#FAF7F1] border-[#1E2852]'
                          : 'bg-[#F6F1E7] text-[#1F1B18] border-[#DDD2C0]'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Price (₹)', val: pPrice, set: setPPrice, min: '1' },
                  { label: 'MOQ', val: pMoq, set: setPMoq, min: '1' },
                  { label: 'Max Qty', val: pMaxQty, set: setPMaxQty, min: '0' },
                  { label: 'Ready Stock', val: pReady, set: setPReady, min: '0' },
                  { label: 'Monthly Cap.', val: pMonthly, set: setPMonthly, min: '0' },
                  { label: 'Lead Days', val: pLeadDays, set: setPLeadDays, min: '1' },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="block text-xs font-semibold text-[#1F1B18] mb-1">{f.label}</label>
                    <input
                      type="number"
                      min={f.min}
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      className="w-full min-h-[44px] px-2.5 border border-[#DDD2C0] bg-[#FAF7F1] text-sm tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-3 border border-dashed border-[#DDD2C0] bg-[#F6F1E7] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#1F1B18]">
                      {lang === 'hi' ? 'उत्पाद फ़ोटो अपलोड (Firebase Storage · JPEG/PNG ≤ 5 MB)' : 'Product Photo Upload (Firebase Storage · JPEG/PNG ≤ 5 MB)'}
                    </p>
                    <p className="text-[11px] text-[#635A50]">
                      {lang === 'hi'
                        ? `फ़ाइल सुरक्षित रूप से businesses/${activeBusiness.businessId}/public/ में अपलोड होगी।`
                        : `Uploaded to businesses/${activeBusiness.businessId}/public/ matching Storage rules.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="min-h-[40px] px-3 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold inline-flex items-center gap-1.5 rounded-sm cursor-pointer">
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'hi' ? 'फ़ोटो चुनें' : 'Choose / Capture Photo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          void handlePickProductPhoto(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {pPhotoPreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setPPhotoPreview(null);
                          setPPhotoBlob(null);
                          setPPhotoError(null);
                        }}
                        className="min-h-[40px] px-3 border border-[#DDD2C0] text-xs text-[#9E2F26] rounded-sm cursor-pointer"
                      >
                        {lang === 'hi' ? 'हटाएँ' : 'Remove'}
                      </button>
                    )}
                  </div>
                </div>
                {pPhotoPreview && (
                  <div className="flex items-center gap-3">
                    <img
                      src={pPhotoPreview}
                      alt={lang === 'hi' ? 'चयनित उत्पाद फ़ोटो पूर्वावलोकन' : 'Selected product photo preview'}
                      className="w-20 h-20 object-cover border border-[#DDD2C0]"
                    />
                    <span className="text-xs text-[#2D6A4F] inline-flex items-center gap-1">
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      {lang === 'hi' ? 'सहेजते समय अपलोड के लिए तैयार' : 'Ready to upload on save'}
                    </span>
                  </div>
                )}
                {pPhotoError && <StatusText tone="error" label={pPhotoError} />}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                    {lang === 'hi' ? 'सार्वजनिक चित्र URL (वैकल्पिक, यदि Storage बंद हो)' : 'Public Image URL fallback (optional, https://)'}
                  </label>
                  <input
                    type="url"
                    value={pImageUrl}
                    onChange={(e) => setPImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                    {lang === 'hi' ? 'कस्टमाइज़ेशन विकल्प' : 'Customisation Options'}
                  </label>
                  <input
                    type="text"
                    value={pCustom}
                    onChange={(e) => setPCustom(e.target.value)}
                    placeholder="Gift box, engraving, bulk finish"
                    className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                  {lang === 'hi' ? 'शिल्प विवरण' : 'Product Story & Materials'}
                </label>
                <textarea
                  rows={3}
                  value={pStory}
                  onChange={(e) => setPStory(e.target.value)}
                  className="w-full p-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busyId === 'create-product'}
                  className="min-h-[48px] px-5 bg-[#1E2852] text-[#FAF7F1] text-sm font-semibold inline-flex items-center gap-2 rounded-sm cursor-pointer disabled:opacity-60"
                >
                  {busyId === 'create-product' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{lang === 'hi' ? 'समीक्षा के लिए भेजें' : 'Submit for Review'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === 'create-product'}
                  onClick={(e) => void handleCreateProduct(e, 'draft')}
                  className="min-h-[48px] px-5 border border-[#DDD2C0] text-[#1F1B18] text-sm font-medium rounded-sm cursor-pointer"
                >
                  {lang === 'hi' ? 'ड्राफ्ट सहेजें' : 'Save as Draft'}
                </button>
              </div>
            </form>
          )}

          {scopedProducts.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">
              {lang === 'hi' ? 'इस व्यवसाय के लिए अभी कोई लाइव उत्पाद नहीं है।' : 'No live Firestore products for this business yet. Add your first product above.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scopedProducts.map((p) => (
                <div key={p.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wide text-[#9E4B32] font-semibold">
                        {(p.productTypes || ['regional']).join(' · ')} · {p.listingStatus}
                      </p>
                      <h3 className="font-display text-xl font-semibold text-[#1F1B18] truncate">{p.name}</h3>
                      <p className="text-xs text-[#635A50]">
                        {getDistrictLabel(p.district, lang, DISTRICT_HINDI_MAP)} · {getCategoryLabel(p.category, lang)}
                      </p>
                    </div>
                    <p className="font-semibold text-[#1F1B18] tabular-nums whitespace-nowrap">
                      {formatInr(p.priceInr)}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs border-y border-[#ECE4D6] py-2 tabular-nums">
                    <div>
                      <span className="text-[#635A50] block">MOQ</span>
                      <span className="font-semibold">{p.minimumOrderQuantity ?? 1}</span>
                    </div>
                    <div>
                      <span className="text-[#635A50] block">ATP</span>
                      <span className="font-semibold">{p.availableToPromise ?? p.available}</span>
                    </div>
                    <div>
                      <span className="text-[#635A50] block">{lang === 'hi' ? 'समय' : 'Lead'}</span>
                      <span className="font-semibold">{p.leadDays}d</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {p.listingStatus === 'draft' && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => void handleListingStatus(p.id, 'pending')}
                        className="min-h-[40px] px-3 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer"
                      >
                        {lang === 'hi' ? 'समीक्षा हेतु भेजें' : 'Submit for Review'}
                      </button>
                    )}
                    {p.listingStatus === 'active' && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => void handleListingStatus(p.id, 'paused')}
                        className="min-h-[40px] px-3 border border-[#DDD2C0] text-xs font-medium text-[#1F1B18] rounded-sm cursor-pointer"
                      >
                        {lang === 'hi' ? 'रोकें' : 'Pause'}
                      </button>
                    )}
                    {p.listingStatus === 'paused' && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => void handleListingStatus(p.id, 'pending')}
                        className="min-h-[40px] px-3 border border-[#1E2852] text-xs font-medium text-[#1E2852] rounded-sm cursor-pointer"
                      >
                        {lang === 'hi' ? 'पुनः समीक्षा हेतु भेजें' : 'Resubmit'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Workshop Posts & Updates Tab (Owner/Admin Only) */}
      {tab === 'posts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleSavePost(e)}
            className="lg:col-span-5 bg-[#FAF7F1] border border-[#DDD2C0] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-[#1F1B18]">
                {editingPostId
                  ? (lang === 'hi' ? 'पोस्ट संपादित करें' : 'Edit Workshop Post')
                  : (lang === 'hi' ? 'नई कार्यशाला पोस्ट' : 'New Workshop Post')}
              </h2>
              {editingPostId && (
                <button
                  type="button"
                  onClick={resetPostForm}
                  className="text-xs text-[#635A50] underline cursor-pointer"
                >
                  {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                </button>
              )}
            </div>
            <p className="text-xs text-[#635A50]">
              {lang === 'hi'
                ? 'केवल आप (व्यवसाय स्वामी) अपनी प्रोफ़ाइल पर पोस्ट जोड़, संपादित या हटा सकते हैं।'
                : 'Owner-only publishing: only authorized owners of this business can create, edit, publish, or delete workshop updates.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                  {lang === 'hi' ? 'पोस्ट प्रकार' : 'Post Type'}
                </label>
                <select
                  value={postType}
                  onChange={(e) => setPostType(e.target.value as BusinessPostType)}
                  className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                >
                  {POST_TYPES.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {lang === 'hi' ? pt.hi : pt.en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                  {lang === 'hi' ? 'शिल्प श्रेणी' : 'Craft Category'}
                </label>
                <select
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value as CraftCategory)}
                  className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {getCategoryLabel(c, lang)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                {lang === 'hi' ? 'शीर्षक *' : 'Headline *'}
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder={lang === 'hi' ? 'जैसे, दिवाली बैच के 60 पीतल दीये तैयार' : 'e.g., 60 hand-engraved brass urli pieces ready'}
                className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                {lang === 'hi' ? 'अपडेट विवरण *' : 'Update Message *'}
              </label>
              <textarea
                required
                rows={4}
                maxLength={1200}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder={lang === 'hi' ? 'सामग्री, डिस्पैच समय या कार्यशाला कहानी लिखें…' : 'Share batch readiness, craft process, lead time, or bulk availability…'}
                className="w-full p-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1F1B18] mb-1">
                {lang === 'hi' ? 'चित्र URL (वैकल्पिक, https://)' : 'Image URL (optional, https://)'}
              </label>
              <input
                type="url"
                value={postImageUrl}
                onChange={(e) => setPostImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="post-status"
                  checked={postStatus === 'published'}
                  onChange={() => setPostStatus('published')}
                  className="accent-[#1E2852]"
                />
                <span>{lang === 'hi' ? 'तुरंत प्रकाशित करें' : 'Publish immediately'}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="post-status"
                  checked={postStatus === 'draft'}
                  onChange={() => setPostStatus('draft')}
                  className="accent-[#1E2852]"
                />
                <span>{lang === 'hi' ? 'निजी ड्राफ्ट रखें' : 'Keep as draft'}</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={busyId === 'save-post'}
              className="w-full min-h-[48px] px-5 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-semibold inline-flex items-center justify-center gap-2 rounded-sm cursor-pointer disabled:opacity-60"
            >
              {busyId === 'save-post' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {editingPostId
                  ? (lang === 'hi' ? 'बदलाव सहेजें' : 'Save Changes')
                  : postStatus === 'published'
                    ? (lang === 'hi' ? 'पोस्ट प्रकाशित करें' : 'Publish Post')
                    : (lang === 'hi' ? 'ड्राफ्ट सहेजें' : 'Save Draft')}
              </span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? `मेरी पोस्ट (${scopedPosts.length})` : `My Workshop Posts (${scopedPosts.length})`}
            </h2>
            {scopedPosts.length === 0 ? (
              <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 text-sm text-[#635A50]">
                {lang === 'hi'
                  ? 'अभी कोई कार्यशाला पोस्ट नहीं है। खरीदार फ़ीड पर अपना नया बैच या कहानी साझा करें।'
                  : 'No workshop posts for this business yet. Publish an update to appear on your business profile and the buyer discovery feed.'}
              </div>
            ) : (
              scopedPosts.map((post) => {
                const typeMeta = POST_TYPES.find((t) => t.id === post.postType);
                return (
                  <article key={post.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-[11px] uppercase tracking-wide font-semibold text-[#9E4B32]">
                          {lang === 'hi' ? typeMeta?.hi || post.postType : typeMeta?.en || post.postType} ·{' '}
                          <span className={post.status === 'published' ? 'text-[#2D6A4F]' : 'text-[#635A50]'}>
                            {post.status}
                          </span>
                        </p>
                        <h3 className="font-display text-xl font-semibold text-[#1F1B18]">{post.title}</h3>
                      </div>
                      <span className="text-xs text-[#635A50] tabular-nums shrink-0">
                        {formatShortDate(post.updatedAt, lang)}
                      </span>
                    </div>
                    <p className="text-sm text-[#1F1B18]/90 leading-relaxed whitespace-pre-line">{post.body}</p>
                    <div className="flex flex-wrap gap-2 pt-1 border-t border-[#ECE4D6]">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPostId(post.id);
                          setPostTitle(post.title);
                          setPostBody(post.body);
                          setPostType(post.postType);
                          if (post.category) setPostCategory(post.category);
                          setPostImageUrl(post.imageUrl || '');
                          setPostStatus(post.status);
                        }}
                        className="min-h-[40px] px-3 border border-[#DDD2C0] hover:border-[#1E2852] text-xs font-medium text-[#1F1B18] inline-flex items-center gap-1.5 rounded-sm cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{lang === 'hi' ? 'संपादित करें' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => void handleTogglePostPublish(post)}
                        className="min-h-[40px] px-3 border border-[#1E2852] text-xs font-semibold text-[#1E2852] rounded-sm cursor-pointer disabled:opacity-60"
                      >
                        {post.status === 'published'
                          ? (lang === 'hi' ? 'ड्राफ्ट में भेजें' : 'Unpublish')
                          : (lang === 'hi' ? 'प्रकाशित करें' : 'Publish')}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => void handleDeletePost(post)}
                        className="min-h-[40px] px-3 border border-[#DDD2C0] hover:border-[#9E2F26] text-xs font-medium text-[#9E2F26] inline-flex items-center gap-1.5 rounded-sm cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{lang === 'hi' ? 'हटाएँ' : 'Delete'}</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Capacity & ATP Tab */}
      {tab === 'capacity' && (
        <div className="space-y-4">
          <p className="text-sm text-[#635A50]">
            {lang === 'hi'
              ? 'उपलब्ध क्षमता (ATP) = तैयार स्टॉक + मासिक क्षमता − प्रतिबद्ध − आरक्षित। 14 दिन से पुरानी क्षमता को स्टेल माना जाता है।'
              : 'Available-to-Promise (ATP) = ready stock + monthly capacity − committed − reserved. Capacity older than 14 days is flagged stale during bulk matching.'}
          </p>
          {scopedProducts.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">
              {lang === 'hi' ? 'क्षमता अपडेट करने के लिए पहले उत्पाद जोड़ें।' : 'Add a product first to manage live inventory capacity.'}
            </p>
          ) : (
            <div className="space-y-3">
              {scopedProducts.map((p) => {
                const edit = capEdits[p.id] ?? { ready: '0', monthly: '0', leadDays: '14' };
                const stale = isCapacityStale(p.capacityUpdatedAt);
                const ageDays = getCapacityAgeDays(p.capacityUpdatedAt);
                const breakdown = deriveCapacityBreakdown({
                  readyStock: p.readyStock ?? p.available ?? 0,
                  monthlyProductionCapacity: p.monthlyProductionCapacity ?? 0,
                  committedQuantity: p.committedQuantity ?? 0,
                  reservedQuantity: p.reservedQuantity ?? 0,
                });
                return (
                  <div key={p.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-[#1F1B18]">{p.name}</h3>
                        <p className="text-xs text-[#635A50] tabular-nums">
                          {lang === 'hi' ? 'तैयार उपलब्ध:' : 'Avail. Ready:'} {breakdown.availableReadyStock} ·{' '}
                          {lang === 'hi' ? 'उत्पादन उपलब्ध:' : 'Avail. Prod:'} {breakdown.availableProductionCapacity} ·{' '}
                          {lang === 'hi' ? 'आरक्षित:' : 'Reserved:'} {breakdown.reservedQuantity} ·{' '}
                          {lang === 'hi' ? 'प्रतिबद्ध:' : 'Committed:'} {breakdown.committedQuantity} ·{' '}
                          <strong className="text-[#1E2852]">ATP: {breakdown.availableToPromise}</strong>
                        </p>
                      </div>
                      <span className={`text-xs font-semibold ${stale ? 'text-[#9E2F26]' : 'text-[#635A50]'}`}>
                        {stale
                          ? lang === 'hi'
                            ? `अपडेट आवश्यक (${ageDays ?? '>14'} दिन पुराना)`
                            : `Stale (${ageDays ?? '>14'}d old)`
                          : ageDays !== null
                            ? lang === 'hi'
                              ? `${ageDays} दिन पहले अपडेट`
                              : `Updated ${ageDays}d ago`
                            : ''}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-xs text-[#635A50] mb-1">Ready Stock</label>
                        <input
                          type="number"
                          min="0"
                          value={edit.ready}
                          onChange={(e) =>
                            setCapEdits((prev) => ({
                              ...prev,
                              [p.id]: { ...edit, ready: e.target.value },
                            }))
                          }
                          className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#635A50] mb-1">Monthly Cap.</label>
                        <input
                          type="number"
                          min="0"
                          value={edit.monthly}
                          onChange={(e) =>
                            setCapEdits((prev) => ({
                              ...prev,
                              [p.id]: { ...edit, monthly: e.target.value },
                            }))
                          }
                          className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#635A50] mb-1">Lead Days</label>
                        <input
                          type="number"
                          min="1"
                          value={edit.leadDays}
                          onChange={(e) =>
                            setCapEdits((prev) => ({
                              ...prev,
                              [p.id]: { ...edit, leadDays: e.target.value },
                            }))
                          }
                          className="w-full min-h-[44px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => void handleSaveCapacity(p.id)}
                        className="min-h-[44px] px-4 bg-[#1E2852] text-[#FAF7F1] text-sm font-semibold rounded-sm cursor-pointer disabled:opacity-60"
                      >
                        {busyId === p.id ? 'Saving…' : lang === 'hi' ? 'अपडेट करें' : 'Save ATP'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* RFQ Inbox Tab */}
      {tab === 'rfqs' && (
        <div className="space-y-4">
          {rfqs.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">
              {lang === 'hi' ? 'अभी कोई RFQ आमंत्रण नहीं आया है।' : 'No bulk RFQ invitations yet. Once buyers invite your business, they will appear here.'}
            </p>
          ) : (
            <div className="space-y-3">
              {rfqs.map((rfq) => (
                <div key={rfq.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#9E4B32]">
                      {getCategoryLabel(rfq.category, lang)} · {rfq.status}
                    </p>
                    <p className="font-semibold text-[#1F1B18] tabular-nums">
                      {rfq.quantityRequested} pcs → {rfq.deliveryCity} ({lang === 'hi' ? 'आवश्यक तिथि:' : 'Needed by:'} {rfq.neededBy})
                    </p>
                    {rfq.note && <p className="text-xs text-[#635A50]">{rfq.note}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {rfq.status !== 'quoted' && rfq.status !== 'declined' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleOpenQuote(rfq)}
                          className="min-h-[44px] px-4 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer"
                        >
                          {lang === 'hi' ? 'कोटेशन भेजें' : 'Submit Quote'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void updateRfqStatus(rfq.id, 'declined').then(() =>
                              setRfqs((prev) => prev.map((r) => (r.id === rfq.id ? { ...r, status: 'declined' } : r))),
                            )
                          }
                          className="min-h-[44px] px-3 border border-[#DDD2C0] text-xs text-[#635A50] rounded-sm cursor-pointer"
                        >
                          {lang === 'hi' ? 'अस्वीकार' : 'Decline'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {quotingRfq && (
            <form onSubmit={handleSubmitQuote} className="bg-[#FAF7F1] border-2 border-[#1E2852] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold text-[#1F1B18]">
                  {lang === 'hi' ? 'RFQ कोटेशन भेजें' : 'Send Structured Quote'}
                </h3>
                <button
                  type="button"
                  onClick={() => setQuotingRfq(null)}
                  className="text-xs text-[#635A50] underline cursor-pointer"
                >
                  {lang === 'hi' ? 'बंद करें' : 'Close'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Qty Offered *</label>
                  <input type="number" required min="1" value={qQty} onChange={(e) => setQQty(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Unit Price (₹) *</label>
                  <input type="number" required min="1" value={qPrice} onChange={(e) => setQPrice(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Shipping Est. (₹)</label>
                  <input type="number" min="0" value={qShipping} onChange={(e) => setQShipping(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Lead Days *</label>
                  <input type="number" required min="1" value={qLeadDays} onChange={(e) => setQLeadDays(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">MOQ *</label>
                  <input type="number" required min="1" value={qMoq} onChange={(e) => setQMoq(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Valid Until *</label>
                  <input type="date" required value={qValidUntil} onChange={(e) => setQValidUntil(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Link Live Product (optional, reserves ATP on award)</label>
                <select value={qProductId} onChange={(e) => setQProductId(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm bg-[#FAF7F1]">
                  <option value="">— Custom quoted item —</option>
                  {scopedProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (ATP: {p.availableToPromise ?? p.available})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Notes / Packaging / Terms</label>
                <textarea rows={2} value={qNotes} onChange={(e) => setQNotes(e.target.value)} className="w-full p-3 border border-[#DDD2C0] text-sm" />
              </div>
              <button
                type="submit"
                disabled={busyId === `quote-${quotingRfq.id}`}
                className="min-h-[48px] px-6 bg-[#1E2852] text-[#FAF7F1] text-sm font-semibold rounded-sm cursor-pointer disabled:opacity-60"
              >
                {lang === 'hi' ? 'कोटेशन जमा करें' : 'Send Quote'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* My Quotes Tab */}
      {tab === 'quotes' && (
        <div className="space-y-3">
          {revisingQuote && (
            <form onSubmit={handleSaveQuoteRevision} className="bg-[#FAF7F1] border-2 border-[#1E2852] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold text-[#1F1B18]">
                  {lang === 'hi' ? `कोटेशन संशोधन (Rev ${revisingQuote.revision + 1})` : `Revise Quote (Rev ${revisingQuote.revision + 1})`}
                </h3>
                <button type="button" onClick={() => setRevisingQuote(null)} className="text-xs text-[#635A50] underline cursor-pointer">
                  {lang === 'hi' ? 'बंद करें' : 'Close'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Qty Offered</label>
                  <input type="number" min="1" required value={revQty} onChange={(e) => setRevQty(e.target.value)} className="w-full min-h-[42px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Unit Price (₹)</label>
                  <input type="number" min="1" required value={revPrice} onChange={(e) => setRevPrice(e.target.value)} className="w-full min-h-[42px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Lead Days</label>
                  <input type="number" min="1" required value={revLeadDays} onChange={(e) => setRevLeadDays(e.target.value)} className="w-full min-h-[42px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">MOQ</label>
                  <input type="number" min="1" required value={revMoq} onChange={(e) => setRevMoq(e.target.value)} className="w-full min-h-[42px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold mb-1">Valid Until</label>
                  <input type="date" required value={revValidUntil} onChange={(e) => setRevValidUntil(e.target.value)} className="w-full min-h-[42px] px-3 border border-[#DDD2C0] text-sm tabular-nums" />
                </div>
              </div>
              <textarea rows={2} value={revNotes} onChange={(e) => setRevNotes(e.target.value)} placeholder="Revision note..." className="w-full p-2.5 border border-[#DDD2C0] text-sm" />
              <button type="submit" disabled={busyId === revisingQuote.id} className="min-h-[44px] px-5 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-50">
                {lang === 'hi' ? 'संशोधन भेजें' : 'Submit Revision'}
              </button>
            </form>
          )}

          {scopedQuotes.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">
              {lang === 'hi' ? 'आपने अभी कोई कोटेशन नहीं भेजा है।' : 'No quotes submitted for this business yet.'}
            </p>
          ) : (
            scopedQuotes.map((q) => {
              const editable =
                q.status === 'submitted' || q.status === 'revised' || q.status === 'clarification_requested';
              return (
                <div key={q.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold text-[#1F1B18] tabular-nums">
                      {q.quantityOffered} pcs @ {formatInr(q.unitPriceInr)} = {formatInr(q.subtotalInr)}{' '}
                      <span className="text-xs font-normal text-[#635A50]">(Rev {q.revision})</span>
                    </p>
                    <p className="text-xs text-[#635A50]">
                      Lead: {q.leadDays}d · Valid until {q.validUntil} · Updated {formatShortDate(q.updatedAt, lang)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase text-[#1E2852] mr-1">{q.status.replace(/_/g, ' ')}</span>
                    {editable && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenReviseQuote(q)}
                          className="min-h-[38px] px-3 border border-[#1E2852] text-[#1E2852] text-xs font-semibold rounded-sm cursor-pointer"
                        >
                          {lang === 'hi' ? 'संशोधित करें' : 'Revise'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === q.id}
                          onClick={() => void handleWithdrawQuote(q)}
                          className="min-h-[38px] px-3 border border-[#9E2F26] text-[#9E2F26] text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-50"
                        >
                          {lang === 'hi' ? 'वापस लें' : 'Withdraw'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Awarded Allocations Tab */}
      {tab === 'allocations' && (
        <div className="space-y-3">
          {allocations.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">
              {lang === 'hi' ? 'अभी कोई ऑर्डर आवंटन नहीं है।' : 'No awarded bulk allocations yet.'}
            </p>
          ) : (
            allocations.map((alloc) => (
              <div key={alloc.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#635A50] font-mono">{alloc.orderId}</p>
                    <p className="font-semibold text-[#1F1B18] tabular-nums">
                      {alloc.quantity} pcs @ {formatInr(alloc.unitPriceInr)}
                    </p>
                    {alloc.trackingRef && (
                      <p className="text-xs text-[#635A50] font-mono">Tracking: {alloc.trackingRef}</p>
                    )}
                  </div>
                  <span className="text-xs font-semibold uppercase text-[#1E2852]">{alloc.status.replace(/_/g, ' ')}</span>
                </div>
                {alloc.status === 'pending' && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={trackingInputs[alloc.id] ?? ''}
                      onChange={(e) =>
                        setTrackingInputs((prev) => ({ ...prev, [alloc.id]: e.target.value }))
                      }
                      placeholder={lang === 'hi' ? 'ट्रैकिंग / बैच नोट (वैकल्पिक)' : 'Optional tracking / dispatch note'}
                      className="flex-1 min-h-[44px] px-3 border border-[#DDD2C0] text-sm"
                    />
                    <button
                      type="button"
                      disabled={busyId === alloc.id}
                      onClick={() => void handleRespondAllocation(alloc, 'accepted')}
                      className="min-h-[44px] px-4 bg-[#2D6A4F] text-white text-xs font-semibold rounded-sm cursor-pointer"
                    >
                      {lang === 'hi' ? 'स्वीकार करें' : 'Accept'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === alloc.id}
                      onClick={() => void handleRespondAllocation(alloc, 'declined')}
                      className="min-h-[44px] px-4 border border-[#9E2F26] text-[#9E2F26] text-xs font-semibold rounded-sm cursor-pointer"
                    >
                      {lang === 'hi' ? 'अस्वीकार करें' : 'Decline & Release'}
                    </button>
                  </div>
                )}
                {(alloc.status === 'accepted' ||
                  alloc.status === 'in_production' ||
                  alloc.status === 'ready_for_dispatch' ||
                  alloc.status === 'dispatched' ||
                  alloc.status === 'delayed') && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={trackingInputs[alloc.id] ?? ''}
                      onChange={(e) =>
                        setTrackingInputs((prev) => ({ ...prev, [alloc.id]: e.target.value }))
                      }
                      placeholder={lang === 'hi' ? 'शिपिंग / ट्रैकिंग संदर्भ' : 'Dispatch / courier tracking ref'}
                      className="flex-1 min-h-[42px] px-3 border border-[#DDD2C0] text-sm"
                    />
                    {(alloc.status === 'accepted' || alloc.status === 'delayed') && (
                      <button
                        type="button"
                        disabled={busyId === alloc.id}
                        onClick={() => void handleAllocationMilestone(alloc, 'in_production')}
                        className="min-h-[42px] px-3 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer"
                      >
                        {lang === 'hi' ? 'उत्पादन शुरू' : 'Start Production'}
                      </button>
                    )}
                    {(alloc.status === 'accepted' || alloc.status === 'in_production' || alloc.status === 'delayed') && (
                      <button
                        type="button"
                        disabled={busyId === alloc.id}
                        onClick={() => void handleAllocationMilestone(alloc, 'ready_for_dispatch')}
                        className="min-h-[42px] px-3 border border-[#1E2852] text-[#1E2852] text-xs font-semibold rounded-sm cursor-pointer"
                      >
                        {lang === 'hi' ? 'भेजने हेतु तैयार' : 'Mark Ready'}
                      </button>
                    )}
                    {alloc.status === 'ready_for_dispatch' && (
                      <button
                        type="button"
                        disabled={busyId === alloc.id}
                        onClick={() => void handleAllocationMilestone(alloc, 'dispatched')}
                        className="min-h-[42px] px-3 bg-[#2D6A4F] text-white text-xs font-semibold rounded-sm cursor-pointer"
                      >
                        {lang === 'hi' ? 'डिस्पैच किया' : 'Mark Dispatched'}
                      </button>
                    )}
                    {alloc.status === 'dispatched' && (
                      <button
                        type="button"
                        disabled={busyId === alloc.id}
                        onClick={() => void handleAllocationMilestone(alloc, 'delivered')}
                        className="min-h-[42px] px-3 bg-[#2D6A4F] text-white text-xs font-semibold rounded-sm cursor-pointer"
                      >
                        {lang === 'hi' ? 'वितरित चिह्नित करें' : 'Mark Delivered'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* GI Claims Tab */}
      {tab === 'gi' && (
        <form onSubmit={handleSubmitGiClaim} className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-6 space-y-4 max-w-2xl">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'GI रिकॉर्ड दावा जमा करें' : 'Submit a GI Record Claim'}
            </h2>
            <p className="text-xs text-[#635A50] mt-1">
              {lang === 'hi'
                ? 'सरकारी GI रजिस्ट्री संदर्भ केवल एडमिन समीक्षा के बाद ही "GI रिकॉर्ड जाँचा गया" दिखाया जाएगा।'
                : 'Submitting a GI claim does not mark your listing as GI-verified. Claims are reviewed manually against official registry references.'}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">GI Name *</label>
              <input required type="text" value={giName} onChange={(e) => setGiName(e.target.value)} placeholder="e.g., Moradabad Metal Craft" className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Registry Application / Cert. Ref *</label>
              <input required type="text" value={giRegRef} onChange={(e) => setGiRegRef(e.target.value)} placeholder="e.g., GI App No. 413" className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Registered Proprietor</label>
              <input type="text" value={giProprietor} onChange={(e) => setGiProprietor(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Authorised User Ref (if any)</label>
              <input type="text" value={giAuthRef} onChange={(e) => setGiAuthRef(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Linked Product (optional)</label>
            <select value={giProductId} onChange={(e) => setGiProductId(e.target.value)} className="w-full min-h-[44px] px-3 border border-[#DDD2C0] text-sm bg-[#FAF7F1]">
              <option value="">— Business-level claim —</option>
              {myProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Source URLs (comma or newline separated, https://)</label>
            <textarea rows={2} value={giSources} onChange={(e) => setGiSources(e.target.value)} placeholder="https://ipindia.gov.in/..." className="w-full p-3 border border-[#DDD2C0] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Evidence Notes</label>
            <textarea rows={3} value={giNotes} onChange={(e) => setGiNotes(e.target.value)} className="w-full p-3 border border-[#DDD2C0] text-sm" />
          </div>
          <button
            type="submit"
            disabled={busyId === 'gi-claim'}
            className="min-h-[48px] px-6 bg-[#1E2852] text-[#FAF7F1] text-sm font-semibold rounded-sm cursor-pointer disabled:opacity-60"
          >
            {busyId === 'gi-claim' ? 'Submitting…' : lang === 'hi' ? 'समीक्षा के लिए भेजें' : 'Submit GI Claim'}
          </button>
        </form>
      )}
    </div>
  );
}
