import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ALL_DISTRICTS, DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import {
  fetchBusinessPrivate,
  saveBusinessProfile,
  uploadBusinessDocument,
} from '../lib/businessService';
import { getDistrictLabel } from '../lib/i18n';
import { Link, useRouter } from '../lib/router';
import type { CraftCategory } from '../types/catalog';
import type { BusinessDocumentMeta, BusinessType } from '../types/marketplace';

const BUSINESS_TYPES: Array<{ key: BusinessType; en: string; hi: string; descEn: string; descHi: string }> = [
  { key: 'artisan', en: 'Artisan / Individual Producer', hi: 'कारीगर / स्वतंत्र उत्पादक', descEn: 'Handcraft makers & family workshops', descHi: 'हस्तशिल्प कलाकार और परिवार की कार्यशाला' },
  { key: 'manufacturer', en: 'Manufacturer', hi: 'निर्माता / फ़ैक्ट्री', descEn: 'Small or mid-size production units', descHi: 'लघु या मध्यम उत्पादन इकाई' },
  { key: 'cooperative', en: 'Cooperative', hi: 'सहकारी समिति', descEn: 'Registered craft cooperatives and guilds', descHi: 'पंजीकृत कारीगर सहकारी समितियाँ' },
  { key: 'shg', en: 'Self-Help Group (SHG)', hi: 'स्वयं सहायता समूह (SHG)', descEn: 'Women & village artisan self-help groups', descHi: 'महिला एवं ग्रामीण कारीगर स्वयं सहायता समूह' },
  { key: 'fpo', en: 'Farmer / Craft FPO', hi: 'FPO / उत्पादक संगठन', descEn: 'Registered producer organisations', descHi: 'पंजीकृत उत्पादक संगठन' },
  { key: 'wholesaler', en: 'Wholesaler', hi: 'थोक विक्रेता', descEn: 'Regional bulk trade & stock supply', descHi: 'थोक आपूर्ति एवं स्टॉक व्यापारी' },
  { key: 'distributor', en: 'Distributor', hi: 'वितरक (डिस्ट्रीब्यूटर)', descEn: 'Multi-district supply & warehousing', descHi: 'कई जिलों में वितरण एवं गोदाम' },
  { key: 'retailer', en: 'Retailer / Boutique', hi: 'रिटेलर / दुकानदार', descEn: 'Stores buying and selling regional crafts', descHi: 'शिल्प विक्रय स्टोर एवं बुटीक' },
  { key: 'exporter', en: 'Exporter', hi: 'निर्यातक', descEn: 'International sourcing & export orders', descHi: 'अंतर्राष्ट्रीय ऑर्डर एवं निर्यात' },
];

const CATEGORIES: CraftCategory[] = [
  'brass', 'metal', 'glass', 'wood', 'perfume', 'pottery', 'textile', 'stone', 'food', 'music', 'leather', 'craft',
];

const STEPS = [
  { en: 'Type', hi: 'प्रकार' },
  { en: 'Details', hi: 'विवरण' },
  { en: 'Location', hi: 'स्थान' },
  { en: 'Capabilities', hi: 'क्षमता' },
  { en: 'Contact & Privacy', hi: 'संपर्क' },
  { en: 'Review & Submit', hi: 'समीक्षा' },
];

export function BusinessRegisterPage() {
  const { lang, t } = useLanguage();
  const { authReady, firebaseUser, profile, userBusinesses, refreshBusinesses } = useAuth();
  const { navigate } = useRouter();

  const existingBiz = userBusinesses[0];
  const [step, setStep] = useState(0);
  const [businessId, setBusinessId] = useState<string | undefined>(existingBiz?.businessId);
  const [businessType, setBusinessType] = useState<BusinessType>(existingBiz?.businessType ?? 'artisan');
  const [displayName, setDisplayName] = useState(existingBiz?.displayName ?? '');
  const [publicDescription, setPublicDescription] = useState(existingBiz?.publicDescription ?? '');
  const [categories, setCategories] = useState<CraftCategory[]>(existingBiz?.categories ?? ['brass']);
  const [district, setDistrict] = useState(existingBiz?.district ?? 'Moradabad');
  const [serviceAreasText, setServiceAreasText] = useState(
    existingBiz?.serviceAreas.join(', ') ?? 'Uttar Pradesh, Delhi NCR',
  );
  const [brandsRepresented, setBrandsRepresented] = useState(existingBiz?.brandsRepresented ?? '');
  const [memberCount, setMemberCount] = useState(existingBiz?.memberCount ? String(existingBiz.memberCount) : '');
  const [yearsActive, setYearsActive] = useState(existingBiz?.yearsActive ? String(existingBiz.yearsActive) : '');
  const [capacitySummary, setCapacitySummary] = useState(existingBiz?.productionCapacitySummary ?? '');

  // Private fields (stored separately in businessPrivate)
  const [legalName, setLegalName] = useState('');
  const [registeredAddress, setRegisteredAddress] = useState('');
  const [representativeName, setRepresentativeName] = useState(profile?.displayName ?? '');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(firebaseUser?.email ?? '');
  const [taxRef, setTaxRef] = useState('');
  const [contactPreference, setContactPreference] = useState<'platform_only' | 'phone' | 'email'>('platform_only');

  const [uploadedDocs, setUploadedDocs] = useState<BusinessDocumentMeta[]>([]);
  const [docType, setDocType] = useState<BusinessDocumentMeta['docType']>('registration');
  const [docUploading, setDocUploading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!existingBiz) return;
    setBusinessId(existingBiz.businessId);
    setBusinessType(existingBiz.businessType);
    setDisplayName(existingBiz.displayName);
    setPublicDescription(existingBiz.publicDescription);
    setCategories(existingBiz.categories.length > 0 ? existingBiz.categories : ['brass']);
    setDistrict(existingBiz.district);
    setServiceAreasText(existingBiz.serviceAreas.join(', '));
    setBrandsRepresented(existingBiz.brandsRepresented ?? '');
    setMemberCount(existingBiz.memberCount ? String(existingBiz.memberCount) : '');
    setYearsActive(existingBiz.yearsActive ? String(existingBiz.yearsActive) : '');
    setCapacitySummary(existingBiz.productionCapacitySummary ?? '');
    void fetchBusinessPrivate(existingBiz.businessId).then((priv) => {
      if (!priv) return;
      setLegalName(priv.legalName);
      setRegisteredAddress(priv.registeredAddress);
      setRepresentativeName(priv.representativeName);
      setPhone(priv.phone);
      setEmail(priv.email);
      setTaxRef(priv.taxRef ?? '');
      setContactPreference(priv.contactPreference);
      setUploadedDocs(priv.documents ?? []);
    });
  }, [existingBiz]);

  const handleDocFileChange = async (file: File | undefined) => {
    if (!file || !firebaseUser) return;
    if (!businessId) {
      setDocError(
        lang === 'hi'
          ? 'दस्तावेज़ अपलोड करने से पहले कृपया पहले "ड्राफ़्ट सेव करें" दबाएँ।'
          : 'Please click "Save draft" first to create your business record before uploading documents.',
      );
      return;
    }
    setDocUploading(true);
    setDocError(null);
    try {
      const meta = await uploadBusinessDocument({
        businessId,
        uploaderUid: firebaseUser.uid,
        file,
        docType,
      });
      setUploadedDocs((prev) => [...prev, meta]);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Upload failed.';
      setDocError(
        `Upload could not complete: ${raw}. Verify Firebase Storage is enabled on this project before retrying.`,
      );
    } finally {
      setDocUploading(false);
    }
  };

  const toggleCategory = (cat: CraftCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat],
    );
  };

  const handleSave = async (submitForReview: boolean) => {
    if (!firebaseUser) return;
    setError(null);
    setSavedMsg(null);
    if (displayName.trim().length < 2) {
      setError(lang === 'hi' ? 'कृपया व्यवसाय का नाम लिखें।' : 'Please enter your business name.');
      setStep(1);
      return;
    }
    if (publicDescription.trim().length < 10) {
      setError(
        lang === 'hi'
          ? 'कृपया कम से कम 10 अक्षरों में कार्य का विवरण दें।'
          : 'Please describe your workshop or business (at least 10 characters).',
      );
      setStep(1);
      return;
    }
    if (submitForReview && (!legalName.trim() || !representativeName.trim() || !registeredAddress.trim())) {
      setError(
        lang === 'hi'
          ? 'समीक्षा के लिए कानूनी नाम, प्रतिनिधि नाम और पता आवश्यक है।'
          : 'Legal name, representative name, and address are required before submitting for review.',
      );
      setStep(4);
      return;
    }

    setSaving(true);
    try {
      const id = await saveBusinessProfile({
        businessId,
        ownerUid: firebaseUser.uid,
        businessType,
        displayName,
        publicDescription,
        categories,
        district,
        state: 'Uttar Pradesh',
        serviceAreas: serviceAreasText.split(',').map((s) => s.trim()).filter(Boolean),
        brandsRepresented,
        memberCount: memberCount ? Number(memberCount) : undefined,
        yearsActive: yearsActive ? Number(yearsActive) : undefined,
        productionCapacitySummary: capacitySummary,
        legalName: legalName || displayName,
        registeredAddress: registeredAddress || `${district}, Uttar Pradesh`,
        representativeName: representativeName || profile?.displayName || 'Representative',
        phone,
        email: email || firebaseUser.email || '',
        taxRef,
        contactPreference,
        submitForReview,
      });
      setBusinessId(id);
      await refreshBusinesses();
      setSavedMsg(
        submitForReview
          ? lang === 'hi'
            ? 'आपकी प्रोफ़ाइल समीक्षा के लिए जमा हो गई है (स्थिति: लंबित)।'
            : 'Your business profile has been submitted for review (status: Submitted — not yet verified).'
          : lang === 'hi'
            ? 'ड्राफ़्ट Firestore में सेव हो गया है।'
            : 'Draft saved securely in Firestore.',
      );
      if (submitForReview) {
        setTimeout(() => navigate('/seller/dashboard'), 900);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save business profile.');
    } finally {
      setSaving(false);
    }
  };

  if (authReady && !firebaseUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'व्यवसाय पंजीकरण' : 'Register Your Business'}
          </h1>
          <p className="text-sm text-[#635A50]">
            {lang === 'hi'
              ? 'कारीगर, निर्माता या वितरक प्रोफ़ाइल बनाने के लिए कृपया पहले लॉगिन करें।'
              : 'Please sign in first to create your producer, manufacturer, wholesaler, or distributor profile.'}
          </p>
          <Link
            to="/login"
            className="min-h-[48px] px-6 bg-[#1E2852] text-[#FAF7F1] text-sm font-medium inline-flex items-center gap-2 rounded-sm"
          >
            <span>{t.navSignIn}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1.5 border-b border-[#DDD2C0] pb-4">
        <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
          {lang === 'hi' ? 'व्यवसाय ऑनबोर्डिंग' : 'Business Onboarding'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18]">
          {lang === 'hi' ? 'अपना व्यवसाय पंजीकृत करें' : 'Register Your Business Profile'}
        </h1>
        <p className="text-sm text-[#635A50]">
          {lang === 'hi'
            ? 'निजी संपर्क जानकारी केवल आप और व्यवस्थापक देख सकते हैं। सार्वजनिक पृष्ठ पर केवल स्वीकृत विवरण दिखता है।'
            : 'Private contact and registration details stay isolated from public storefronts. Profiles remain pending until reviewed.'}
        </p>
      </div>

      {/* Stepper */}
      <ol className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {STEPS.map((s, idx) => (
          <li key={s.en} className="shrink-0">
            <button
              type="button"
              onClick={() => setStep(idx)}
              className={`min-h-[40px] px-3 text-xs font-medium border-b-2 cursor-pointer transition-colors ${
                step === idx
                  ? 'border-[#1E2852] text-[#1E2852]'
                  : idx < step
                    ? 'border-[#9A7434] text-[#9A7434]'
                    : 'border-[#DDD2C0] text-[#635A50]'
              }`}
            >
              {idx + 1}. {lang === 'hi' ? s.hi : s.en}
            </button>
          </li>
        ))}
      </ol>

      <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-8 space-y-6">
        {step === 0 && (
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'व्यवसाय का प्रकार चुनें' : 'Choose your business type'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BUSINESS_TYPES.map((bt) => {
                const active = businessType === bt.key;
                return (
                  <button
                    key={bt.key}
                    type="button"
                    onClick={() => setBusinessType(bt.key)}
                    aria-pressed={active}
                    className={`min-h-[68px] p-4 text-left border rounded-sm cursor-pointer transition-colors ${
                      active
                        ? 'border-[#1E2852] bg-[#1E2852]/5'
                        : 'border-[#DDD2C0] bg-[#F6F1E7] hover:border-[#9A7434]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#1F1B18]">
                      {lang === 'hi' ? bt.hi : bt.en}
                    </p>
                    <p className="text-xs text-[#635A50] mt-0.5">
                      {lang === 'hi' ? bt.descHi : bt.descEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'व्यवसाय का विवरण' : 'Public storefront details'}
            </h2>
            <div className="space-y-1.5">
              <label htmlFor="biz-name" className="text-sm font-medium text-[#1F1B18]">
                {lang === 'hi' ? 'दुकान / कार्यशाला / कंपनी का नाम *' : 'Business / workshop name *'}
              </label>
              <input
                id="biz-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={120}
                placeholder={lang === 'hi' ? 'जैसे: काशी बुनकर सहकारी समिति' : 'e.g. Kashi Loom Cooperative'}
                className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="biz-desc" className="text-sm font-medium text-[#1F1B18]">
                {lang === 'hi' ? 'सार्वजनिक विवरण एवं शिल्प कथा *' : 'Public description & craft story *'}
              </label>
              <textarea
                id="biz-desc"
                rows={4}
                value={publicDescription}
                onChange={(e) => setPublicDescription(e.target.value)}
                maxLength={1000}
                placeholder={
                  lang === 'hi'
                    ? 'आप क्या बनाते या वितरित करते हैं, इसकी जानकारी लिखें।'
                    : 'Describe what you make or distribute, techniques, and bulk/retail capability.'
                }
                className="w-full p-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-[#1F1B18]">
                {lang === 'hi' ? 'मुख्य उत्पाद श्रेणियाँ' : 'Primary product categories'}
              </p>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const selected = categories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      aria-pressed={selected}
                      className={`min-h-[40px] px-3 text-xs font-medium border rounded-sm cursor-pointer ${
                        selected
                          ? 'bg-[#1E2852] text-[#FAF7F1] border-[#1E2852]'
                          : 'bg-[#F6F1E7] text-[#1F1B18] border-[#DDD2C0]'
                      }`}
                    >
                      {t.categories[cat]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'स्थान एवं सेवा क्षेत्र' : 'Location & service area'}
            </h2>
            <div className="space-y-1.5">
              <label htmlFor="biz-district" className="text-sm font-medium text-[#1F1B18]">
                {lang === 'hi' ? 'मुख्य जिला (उत्तर प्रदेश)' : 'Primary district (Uttar Pradesh)'}
              </label>
              <select
                id="biz-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
              >
                {ALL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {getDistrictLabel(d, lang, DISTRICT_HINDI_MAP)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="biz-areas" className="text-sm font-medium text-[#1F1B18]">
                {lang === 'hi' ? 'सेवा / डिलीवरी क्षेत्र (कॉमा से अलग)' : 'Service / delivery regions (comma-separated)'}
              </label>
              <input
                id="biz-areas"
                type="text"
                value={serviceAreasText}
                onChange={(e) => setServiceAreasText(e.target.value)}
                className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'उत्पादन या वितरण क्षमता' : 'Production / distribution details'}
            </h2>
            <div className="space-y-1.5">
              <label htmlFor="biz-cap" className="text-sm font-medium text-[#1F1B18]">
                {lang === 'hi' ? 'मासिक क्षमता / गोदाम सारांश' : 'Monthly capacity / warehousing summary'}
              </label>
              <input
                id="biz-cap"
                type="text"
                value={capacitySummary}
                onChange={(e) => setCapacitySummary(e.target.value)}
                placeholder={lang === 'hi' ? 'जैसे: 1,500 पीस प्रति माह' : 'e.g. 1,500 pieces/month across 6 looms'}
                className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
              />
            </div>
            {(businessType === 'distributor' || businessType === 'wholesaler') && (
              <div className="space-y-1.5">
                <label htmlFor="biz-brands" className="text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'प्रतिनिधित्व वाले ब्रांड / समूह (केवल अधिकृत)' : 'Authorized brands or producer groups represented'}
                </label>
                <input
                  id="biz-brands"
                  type="text"
                  value={brandsRepresented}
                  onChange={(e) => setBrandsRepresented(e.target.value)}
                  className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
                />
              </div>
            )}
            {(businessType === 'cooperative' || businessType === 'producer_group' || businessType === 'shg' || businessType === 'fpo') && (
              <div className="space-y-1.5">
                <label htmlFor="biz-members" className="text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'समूह के सक्रिय सदस्य संख्या' : 'Active artisan / member count'}
                </label>
                <input
                  id="biz-members"
                  type="number"
                  min={1}
                  value={memberCount}
                  onChange={(e) => setMemberCount(e.target.value)}
                  className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label htmlFor="biz-years" className="text-sm font-medium text-[#1F1B18]">
                {lang === 'hi' ? 'संचालन के वर्ष (वैकल्पिक)' : 'Years in operation (optional)'}
              </label>
              <input
                id="biz-years"
                type="number"
                min={0}
                value={yearsActive}
                onChange={(e) => setYearsActive(e.target.value)}
                className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'निजी संपर्क एवं पंजीकरण विवरण' : 'Private registration & contact details'}
            </h2>
            <p className="text-xs text-[#635A50] bg-[#ECE4D6]/60 border border-[#DDD2C0] p-3">
              {lang === 'hi'
                ? 'यह जानकारी सार्वजनिक नहीं होगी। इसे केवल समीक्षा और ऑर्डर समन्वय के लिए सुरक्षित रखा जाता है।'
                : 'Stored separately in restricted records. Never shown publicly on your storefront or QR passports.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="biz-legal" className="text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'कानूनी नाम *' : 'Legal name *'}
                </label>
                <input
                  id="biz-legal"
                  type="text"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="biz-rep" className="text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'स्वामी / प्रतिनिधि नाम *' : 'Owner / representative name *'}
                </label>
                <input
                  id="biz-rep"
                  type="text"
                  value={representativeName}
                  onChange={(e) => setRepresentativeName(e.target.value)}
                  className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="biz-phone" className="text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'फ़ोन नंबर' : 'Phone number'}
                </label>
                <input
                  id="biz-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="biz-email" className="text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'ईमेल पता' : 'Email address'}
                </label>
                <input
                  id="biz-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="biz-addr" className="text-sm font-medium text-[#1F1B18]">
                {lang === 'hi' ? 'पंजीकृत पता *' : 'Registered address *'}
              </label>
              <input
                id="biz-addr"
                type="text"
                value={registeredAddress}
                onChange={(e) => setRegisteredAddress(e.target.value)}
                className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="biz-tax" className="text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'GST / उद्यम संदर्भ (वैकल्पिक)' : 'GST / Udyam reference (optional)'}
                </label>
                <input
                  id="biz-tax"
                  type="text"
                  value={taxRef}
                  onChange={(e) => setTaxRef(e.target.value)}
                  className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="biz-pref" className="text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'संपर्क प्राथमिकता' : 'Contact privacy preference'}
                </label>
                <select
                  id="biz-pref"
                  value={contactPreference}
                  onChange={(e) =>
                    setContactPreference(e.target.value as 'platform_only' | 'phone' | 'email')
                  }
                  className="w-full min-h-[48px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-sm"
                >
                  <option value="platform_only">
                    {lang === 'hi' ? 'केवल प्लेटफ़ॉर्म पर पूछें' : 'Platform enquiry only'}
                  </option>
                  <option value="email">{lang === 'hi' ? 'ईमेल (समीक्षा के बाद)' : 'Email after approval'}</option>
                  <option value="phone">{lang === 'hi' ? 'फ़ोन (समीक्षा के बाद)' : 'Phone after approval'}</option>
                </select>
              </div>
            </div>
            <div className="border-t border-[#DDD2C0] pt-4 space-y-3">
              <div>
                <p className="text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'निजी सत्यापन दस्तावेज़ (PDF/JPG/PNG, अधिकतम 10 MB)' : 'Private Verification Documents (PDF/JPG/PNG, max 10 MB)'}
                </p>
                <p className="text-xs text-[#635A50]">
                  {lang === 'hi'
                    ? 'ये फ़ाइलें केवल स्वामी, अधिकृत सदस्य और एडमिन के लिए सुरक्षित हैं।'
                    : 'Stored privately in Firebase Storage — readable only by business owner, authorized members, and reviewers.'}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as BusinessDocumentMeta['docType'])}
                  className="min-h-[44px] px-3 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-xs"
                >
                  <option value="registration">Business Registration</option>
                  <option value="identity">Representative ID</option>
                  <option value="gi_certificate">GI Certificate / Ref</option>
                  <option value="authorised_user">Authorised User Proof</option>
                  <option value="other">Other</option>
                </select>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  disabled={docUploading}
                  onChange={(e) => void handleDocFileChange(e.target.files?.[0])}
                  className="flex-1 min-h-[44px] p-2 bg-[#F6F1E7] border border-[#DDD2C0] rounded-sm text-xs"
                />
              </div>
              {docUploading && <p className="text-xs text-[#1E2852]">Uploading document securely…</p>}
              {docError && <StatusText tone="error" label={docError} />}
              {uploadedDocs.length > 0 && (
                <ul className="space-y-1 text-xs text-[#1F1B18]">
                  {uploadedDocs.map((d) => (
                    <li key={d.id} className="flex items-center justify-between border border-[#DDD2C0] bg-[#F6F1E7] px-3 py-1.5">
                      <span className="truncate">{d.fileName} ({d.docType})</span>
                      <span className="text-[#9A7434] font-semibold uppercase ml-2">{d.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'समीक्षा और जमा करें' : 'Review & submit for review'}
            </h2>
            <dl className="divide-y divide-[#ECE4D6] text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'व्यवसाय नाम' : 'Business name'}</dt>
                <dd className="font-medium text-[#1F1B18] text-right">{displayName || '—'}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'प्रकार' : 'Type'}</dt>
                <dd className="font-medium text-[#1F1B18] capitalize">{businessType.replace('_', ' ')}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'जिला' : 'District'}</dt>
                <dd className="font-medium text-[#1F1B18]">{getDistrictLabel(district, lang, DISTRICT_HINDI_MAP)}, UP</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'सत्यापन स्थिति' : 'Verification status'}</dt>
                <dd className="font-medium text-[#9E4B32]">
                  {lang === 'hi' ? 'समीक्षा लंबित (सत्यापित नहीं)' : 'Pending review (not yet verified)'}
                </dd>
              </div>
            </dl>
            <div className="bg-[#ECE4D6]/60 border border-[#DDD2C0] p-3 flex items-start gap-2.5 text-xs text-[#635A50]">
              <ShieldCheck className="w-4 h-4 text-[#9A7434] shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                {lang === 'hi'
                  ? 'प्रोफ़ाइल जमा करने के बाद एक व्यवस्थापक इसे सत्यापित करेगा। आप ड्राफ़्ट के रूप में सेव करके बाद में भी पूरा कर सकते हैं।'
                  : 'Profiles are only marked Verified after a platform reviewer checks supporting evidence. GI claims are reviewed separately inside your Seller Dashboard.'}
              </p>
            </div>
          </div>
        )}

        {error && <StatusText tone="error" label={error} />}
        {savedMsg && (
          <div className="flex items-center gap-2 text-sm text-[#1E2852] font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#2F6F4E]" aria-hidden="true" />
            <span>{savedMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DDD2C0]">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="min-h-[44px] px-4 border border-[#DDD2C0] disabled:opacity-40 text-sm font-medium inline-flex items-center gap-1.5 rounded-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? 'पीछे' : 'Back'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(false)}
              className="min-h-[44px] px-4 border border-[#1E2852] text-[#1E2852] text-sm font-medium rounded-sm cursor-pointer disabled:opacity-50"
            >
              {lang === 'hi' ? 'ड्राफ़्ट सेव करें' : 'Save draft'}
            </button>
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                className="min-h-[44px] px-5 bg-[#1E2852] text-[#FAF7F1] text-sm font-medium inline-flex items-center gap-1.5 rounded-sm cursor-pointer"
              >
                <span>{lang === 'hi' ? 'आगे' : 'Next'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave(true)}
                className="min-h-[48px] px-6 bg-[#1E2852] text-[#FAF7F1] text-sm font-semibold inline-flex items-center gap-2 rounded-sm cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{lang === 'hi' ? 'समीक्षा के लिए जमा करें' : 'Submit for review'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
