import { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  ChevronRight,
  Clock,
  Layers,
  MapPin,
  PenSquare,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { fetchPublicBusiness } from '../lib/businessService';
import {
  canManageBusinessResource,
  fetchPublishedPostsByBusiness,
} from '../lib/businessPostService';
import { isCapacityStale } from '../lib/capacityService';
import { formatShortDate } from '../lib/format';
import { getCategoryLabel, getDistrictLabel } from '../lib/i18n';
import {
  fetchProductsByBusiness,
  fetchProductsByBusinessForOwner,
} from '../lib/marketplaceProductService';
import { Link } from '../lib/router';
import type { Product } from '../types/catalog';
import type { BusinessPost, BusinessPublicProfile } from '../types/marketplace';

export function BusinessProfilePage({ businessId }: { businessId: string }) {
  const { lang, t } = useLanguage();
  const { firebaseUser, isAdmin } = useAuth();
  const [business, setBusiness] = useState<BusinessPublicProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [ownerProducts, setOwnerProducts] = useState<Product[]>([]);
  const [posts, setPosts] = useState<BusinessPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setOwnerProducts([]);
    Promise.all([
      fetchPublicBusiness(businessId).catch(() => null),
      fetchProductsByBusiness(businessId).catch(() => []),
      fetchPublishedPostsByBusiness(businessId).catch(() => []),
    ])
      .then(async ([biz, list, bizPosts]) => {
        if (!active) return;
        setBusiness(biz);
        setProducts(list);
        setPosts(bizPosts);
        if (biz && canManageBusinessResource(firebaseUser?.uid, biz.ownerUid, isAdmin)) {
          const allOwned = await fetchProductsByBusinessForOwner(businessId, biz.ownerUid).catch(() => []);
          if (!active) return;
          setOwnerProducts(allOwned);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [businessId, firebaseUser?.uid, isAdmin]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-4">
        <div className="h-10 w-64 bg-[#ECE4D6] animate-pulse" />
        <div className="h-32 bg-[#ECE4D6] animate-pulse" />
      </div>
    );
  }

  if (!business) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-3">
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'व्यवसाय प्रोफ़ाइल उपलब्ध नहीं है' : 'Business storefront not found'}
          </h1>
          <p className="text-sm text-[#635A50]">
            {lang === 'hi'
              ? 'यह प्रोफ़ाइल अभी समीक्षा में है या उपलब्ध नहीं है।'
              : 'This storefront may still be pending review or does not exist.'}
          </p>
          <Link to="/products" className="text-sm font-medium text-[#1E2852] border-b border-[#9A7434]">
            {t.sectionViewAll}
          </Link>
        </div>
      </div>
    );
  }

  const vs = business.publicVerificationSummary;
  const isOwner = canManageBusinessResource(firebaseUser?.uid, business.ownerUid, isAdmin);
  const publicProductMap = new Map(products.map((p) => [p.id, p]));
  if (isOwner) {
    for (const p of ownerProducts) {
      if (p.listingStatus === 'active' && !publicProductMap.has(p.id)) {
        publicProductMap.set(p.id, p);
      }
    }
  }
  const activeProducts = Array.from(publicProductMap.values());
  const ownerPendingProducts = isOwner
    ? ownerProducts.filter((p) => p.listingStatus !== 'active')
    : [];
  const freshListingsCount = activeProducts.filter((p) => !isCapacityStale(p.capacityUpdatedAt)).length;
  const latestCapacityUpdate = activeProducts
    .map((p) => p.capacityUpdatedAt)
    .filter(Boolean)
    .sort()
    .pop();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
        <Link to="/" className="hover:text-[#1E2852]">{t.breadcrumbHome}</Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="text-[#1F1B18]">{business.displayName}</span>
      </nav>

      {/* Owner-only quick management toolbar */}
      {isOwner && (
        <div className="bg-[#1E2852] text-[#FAF7F1] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-semibold">
            {lang === 'hi'
              ? 'आप इस व्यवसाय प्रोफ़ाइल के स्वामी हैं'
              : 'Owner view — manage your storefront from Seller Dashboard'}
          </span>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/seller/products/new"
              className="min-h-[36px] px-3 bg-[#E09F24] text-[#1F1B18] font-semibold inline-flex items-center rounded-sm"
            >
              {lang === 'hi' ? '+ उत्पाद जोड़ें' : '+ Add Listing'}
            </Link>
            <Link
              to="/seller/posts"
              className="min-h-[36px] px-3 border border-[#FAF7F1]/40 text-[#FAF7F1] font-medium inline-flex items-center gap-1.5 rounded-sm"
            >
              <PenSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'hi' ? 'अपडेट पोस्ट लिखें' : 'Write Workshop Post'}</span>
            </Link>
            <Link
              to="/seller/dashboard"
              className="min-h-[36px] px-3 border border-[#FAF7F1]/40 text-[#FAF7F1] font-medium inline-flex items-center rounded-sm"
            >
              {lang === 'hi' ? 'डैशबोर्ड' : 'Dashboard'}
            </Link>
          </div>
        </div>
      )}

      {/* Rich Editorial Storefront Header */}
      <header className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
              {business.supplierRole === 'distributor'
                ? lang === 'hi' ? 'वितरक / व्यापारी' : 'Distributor / Wholesaler'
                : business.supplierRole === 'both'
                  ? lang === 'hi' ? 'निर्माता एवं निर्यातक' : 'Producer & Exporter'
                  : lang === 'hi' ? 'उत्पादक / कार्यशाला' : 'Producer / Workshop'}{' '}
              · {business.businessType.replace(/_/g, ' ')}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18]">
              {business.displayName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#635A50]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
                {getDistrictLabel(business.district, lang, DISTRICT_HINDI_MAP)}, {business.state}
              </span>
              {typeof business.yearsActive === 'number' && business.yearsActive > 0 && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
                  {business.yearsActive} {lang === 'hi' ? 'वर्ष सक्रिय' : 'yrs active'}
                </span>
              )}
              {typeof business.memberCount === 'number' && business.memberCount > 0 && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
                  {business.memberCount} {lang === 'hi' ? 'कारीगर/सदस्य' : 'artisans/members'}
                </span>
              )}
            </div>
          </div>

          <Link
            to={`/requirements/new?category=${encodeURIComponent(business.categories[0] || 'brass')}&district=${encodeURIComponent(business.district)}`}
            className="min-h-[48px] px-5 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-semibold inline-flex items-center justify-center rounded-sm self-start shrink-0"
          >
            {lang === 'hi' ? 'कोटेशन का अनुरोध करें' : 'Request Quote / RFQ'}
          </Link>
        </div>

        <p className="text-[15px] text-[#1F1B18]/85 leading-relaxed max-w-3xl">
          {business.publicDescription}
        </p>

        {/* Distinct metadata strip: categories, capacity freshness, brands */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-[#ECE4D6] py-3.5 text-xs">
          <div>
            <span className="text-[#635A50] block">{lang === 'hi' ? 'शिल्प श्रेणियाँ' : 'Categories'}</span>
            <span className="font-semibold text-[#1F1B18] mt-0.5 block">
              {business.categories.map((c) => getCategoryLabel(c, lang)).join(', ')}
            </span>
          </div>
          <div>
            <span className="text-[#635A50] block">{lang === 'hi' ? 'सक्रिय उत्पाद' : 'Published Listings'}</span>
            <span className="font-semibold text-[#1F1B18] mt-0.5 block tabular-nums">{activeProducts.length}</span>
          </div>
          <div>
            <span className="text-[#635A50] block">{lang === 'hi' ? 'क्षमता ताज़गी' : 'Capacity Freshness'}</span>
            <span className="font-semibold text-[#1F1B18] mt-0.5 inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#9A7434]" aria-hidden="true" />
              {latestCapacityUpdate
                ? `${freshListingsCount}/${activeProducts.length} fresh`
                : lang === 'hi' ? 'कोई अपडेट नहीं' : 'No live ATP yet'}
            </span>
          </div>
          <div>
            <span className="text-[#635A50] block">{lang === 'hi' ? 'क्षमता सारांश' : 'Capacity Summary'}</span>
            <span className="font-semibold text-[#1F1B18] mt-0.5 block">
              {business.productionCapacitySummary || (lang === 'hi' ? 'मांग पर साझा' : 'Shared on RFQ')}
            </span>
          </div>
        </div>

        {/* Distinct verification labels */}
        <div className="flex flex-wrap gap-3 text-xs">
          {vs.businessVerified ? (
            <span className="inline-flex items-center gap-1.5 text-[#2F6F4E] font-medium">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'hi' ? 'व्यवसाय प्रोफ़ाइल समीक्षित' : 'Business profile reviewed'}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[#9E4B32] font-medium">
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
              <span>{t.notYetVerified}</span>
            </span>
          )}
          {vs.identityVerified && (
            <span className="inline-flex items-center gap-1.5 text-[#2F6F4E] font-medium">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'hi' ? 'पहचान सत्यापित' : 'Seller identity verified'}</span>
            </span>
          )}
          {vs.giRecordChecked ? (
            <span className="inline-flex items-center gap-1.5 text-[#1E2852] font-medium">
              <Award className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
              <span>{lang === 'hi' ? 'GI रिकॉर्ड जांचा गया' : 'GI record checked'}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[#635A50]">
              <Award className="w-4 h-4 text-[#9A7434]" aria-hidden="true" />
              <span>{lang === 'hi' ? 'GI दावा असत्यापित' : 'GI claim not yet reviewed'}</span>
            </span>
          )}
        </div>

        <p className="text-xs text-[#635A50]">
          {lang === 'hi'
            ? 'निजी फ़ोन नंबर, ईमेल और पते सार्वजनिक नहीं हैं — ये businessPrivate में सुरक्षित रहते हैं। पूछताछ के लिए RFQ फ़ॉर्म का उपयोग करें।'
            : 'Private phone numbers, emails, and addresses are stored securely in businessPrivate and never exposed publicly.'}
        </p>
      </header>

      {/* Workshop Posts & Updates */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'कार्यशाला अपडेट एवं पोस्ट' : 'Workshop Posts & Updates'}
          </h2>
          <span className="text-xs text-[#635A50] tabular-nums">{posts.length}</span>
        </div>
        {posts.length === 0 ? (
          <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">
            {lang === 'hi'
              ? 'इस व्यवसाय ने अभी कोई सार्वजनिक कार्यशाला अपडेट पोस्ट नहीं किया है।'
              : 'No public workshop updates posted yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {posts.map((post) => (
              <article key={post.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wide">
                  <span className="text-[#9E4B32] font-semibold">
                    {post.postType.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[#635A50] tabular-nums">
                    {formatShortDate(post.updatedAt, lang)}
                  </span>
                </div>
                <h3 className="font-display text-xl font-semibold text-[#1F1B18]">{post.title}</h3>
                {post.imageUrl && (
                  <img
                    src={post.imageUrl}
                    alt={post.title}
                    loading="lazy"
                    className="w-full aspect-[16/9] object-cover border border-[#DDD2C0]"
                  />
                )}
                <p className="text-sm text-[#1F1B18]/85 leading-relaxed whitespace-pre-line">
                  {post.body}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Active Product Listings */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'स्वीकृत उत्पाद सूची' : 'Active Product Listings'}
          </h2>
          <span className="text-xs text-[#635A50] inline-flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-[#9A7434]" aria-hidden="true" />
            <span>
              {lang === 'hi'
                ? 'किसी भी कार्ड पर "+ ड्राफ्ट" दबाकर बहु-आपूर्तिकर्ता ऑर्डर बनाएँ'
                : 'Use "+ Draft" on any card to include in a multi-supplier order'}
            </span>
          </span>
        </div>
        {activeProducts.length === 0 ? (
          <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">
            {lang === 'hi' ? 'अभी कोई सक्रिय उत्पाद सूचीबद्ध नहीं है।' : 'No active listings published yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {activeProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        )}
      </section>

      {/* Owner-only preview of non-active (draft / pending / paused) products */}
      {isOwner && ownerPendingProducts.length > 0 && (
        <section className="space-y-4 border-t border-dashed border-[#9A7434] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
                {lang === 'hi'
                  ? 'स्वामी पूर्वावलोकन: ड्राफ्ट / समीक्षाधीन / रोके गए उत्पाद'
                  : 'Owner Preview: Draft / Pending / Paused Listings'}
              </h2>
              <p className="text-xs text-[#635A50]">
                {lang === 'hi'
                  ? 'ये लिस्टिंग केवल आपको दिखती हैं। सार्वजनिक खरीदारों को वे तभी दिखेंगी जब समीक्षा के बाद सक्रिय (active) हो जाएँ।'
                  : 'Visible only to you (business owner). Public buyers only see listings after review sets them active.'}
              </p>
            </div>
            <Link
              to="/seller/products"
              className="min-h-[40px] px-3.5 border border-[#1E2852] text-[#1E2852] text-xs font-semibold inline-flex items-center rounded-sm"
            >
              {lang === 'hi' ? 'विक्रेता डैशबोर्ड में प्रबंधित करें' : 'Manage in Seller Dashboard'}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ownerPendingProducts.map((item) => (
              <article key={item.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-2.5">
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={lang === 'hi' ? item.nameHi || item.name : item.name}
                    loading="lazy"
                    className="w-full aspect-[4/3] object-cover border border-[#DDD2C0]"
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide font-semibold text-[#9A7434]">
                      {item.listingStatus} · {getCategoryLabel(item.category, lang)}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-[#1F1B18] truncate">
                      {lang === 'hi' ? item.nameHi || item.name : item.name}
                    </h3>
                    <p className="text-xs text-[#635A50]">
                      {getDistrictLabel(item.district, lang, DISTRICT_HINDI_MAP)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[#1F1B18] tabular-nums shrink-0">
                    ₹{item.priceInr}
                  </span>
                </div>
                <p className="text-xs text-[#635A50] line-clamp-2">{item.story}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
