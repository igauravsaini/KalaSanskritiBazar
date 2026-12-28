import { useMemo } from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { getDistrictLabel } from '../lib/i18n';
import { Link } from '../lib/router';

export function DistrictPage({ districtSlug }: { districtSlug: string }) {
  const { lang, t } = useLanguage();
  const { products, producerById, approvedBusinesses } = useCatalog();

  const district = useMemo(() => {
    const clean = decodeURIComponent(districtSlug).trim().toLowerCase().replace(/-/g, ' ');
    if (clean === 'khurja') return 'Bulandshahr';
    return (
      ALL_DISTRICTS.find((d) => d.toLowerCase() === clean) ||
      ALL_DISTRICTS.find((d) => d.toLowerCase().replace(/\s+/g, '-') === districtSlug.toLowerCase()) ||
      null
    );
  }, [districtSlug]);

  const districtProducts = useMemo(() => {
    if (!district) return [];
    return products.filter((p) => p.district === district);
  }, [products, district]);

  const districtBusinesses = useMemo(() => {
    if (!district) return [];
    return approvedBusinesses.filter((b) => b.district === district);
  }, [approvedBusinesses, district]);

  if (!district) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
          {lang === 'hi' ? 'जिला नहीं मिला' : 'District not found'}
        </h1>
        <Link to="/products" className="text-sm text-[#1E2852] border-b border-[#9A7434]">
          {t.sectionViewAll}
        </Link>
      </div>
    );
  }

  const label = getDistrictLabel(district, lang, DISTRICT_HINDI_MAP);
  const giCount = districtProducts.filter((p) => p.productTypes?.includes('gi') || p.isRegistryItem).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
        <Link to="/" className="hover:text-[#1E2852]">{t.breadcrumbHome}</Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <Link to="/products" className="hover:text-[#1E2852]">{t.breadcrumbProducts}</Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="text-[#1F1B18]">{label}</span>
      </nav>

      <header className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'hi' ? 'उत्तर प्रदेश GI एवं क्षेत्रीय क्लस्टर' : 'Uttar Pradesh GI & Regional Cluster'}</span>
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#1F1B18]">{label}</h1>
          <p className="text-sm text-[#635A50]">
            {lang === 'hi'
              ? `${districtProducts.length} सूचीबद्ध शिल्प · ${giCount} GI रजिस्ट्री संदर्भ · ${districtBusinesses.length} स्वीकृत व्यवसाय`
              : `${districtProducts.length} listed crafts · ${giCount} GI-referenced entries · ${districtBusinesses.length} approved businesses`}
          </p>
        </div>
        <Link
          to={`/requirements/new?district=${encodeURIComponent(district)}`}
          className="min-h-[48px] px-5 bg-[#1E2852] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center rounded-sm"
        >
          {lang === 'hi' ? `${label} से थोक ऑर्डर पोस्ट करें` : `Post Requirement for ${label}`}
        </Link>
      </header>

      {districtBusinesses.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'स्वीकृत व्यवसाय एवं कार्यशालाएँ' : 'Approved Businesses & Workshops'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {districtBusinesses.map((biz) => (
              <Link
                key={biz.businessId}
                to={`/business/${encodeURIComponent(biz.businessId)}`}
                className="bg-[#FAF7F1] border border-[#DDD2C0] hover:border-[#9E4B32] p-4 space-y-1 transition-colors"
              >
                <p className="text-xs uppercase tracking-[0.08em] text-[#9A7434] font-semibold">
                  {biz.supplierRole} · {biz.businessType.replace('_', ' ')}
                </p>
                <h3 className="font-display text-xl font-semibold text-[#1F1B18]">{biz.displayName}</h3>
                <p className="text-xs text-[#635A50] line-clamp-2">{biz.publicDescription}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
          {lang === 'hi' ? `${label} के शिल्प एवं उत्पाद` : `Crafts & Products from ${label}`}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {districtProducts.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
