import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Flag,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import {
  fetchPublicPassport,
  generateBatchQrDataUrl,
  getBatchUrl,
} from '../lib/batchService';
import { formatShortDate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { submitReport } from '../lib/marketplaceService';
import { Link } from '../lib/router';
import { classifyPassportVerification } from '../lib/workflowValidation';
import type { PassportVerificationLabel, PublicPassportDTO } from '../types/marketplace';

interface BatchRecordPageProps {
  code: string;
}

const VERIFICATION_TEXT: Record<PassportVerificationLabel, { en: string; hi: string; verified: boolean }> = {
  seller_identity_verified: { en: 'Seller identity verified', hi: 'विक्रेता पहचान सत्यापित', verified: true },
  business_profile_verified: { en: 'Business profile verified', hi: 'व्यवसाय प्रोफ़ाइल सत्यापित', verified: true },
  producer_details_verified: { en: 'Producer details verified', hi: 'उत्पादक विवरण सत्यापित', verified: true },
  gi_registration_checked: { en: 'GI registration record checked', hi: 'GI पंजीकरण रिकॉर्ड जांचा गया', verified: true },
  authorised_user_checked: { en: 'Authorised user record checked', hi: 'अधिकृत उपयोगकर्ता रिकॉर्ड जांचा गया', verified: true },
  batch_records_reviewed: { en: 'Batch records reviewed', hi: 'बैच रिकॉर्ड की समीक्षा की गई', verified: true },
  pending_review: { en: 'Pending review', hi: 'समीक्षा लंबित', verified: false },
  not_verified: { en: 'Not yet verified', hi: 'अभी सत्यापित नहीं', verified: false },
};

export function BatchRecordPage({ code }: BatchRecordPageProps) {
  const { lang, t } = useLanguage();
  const { firebaseUser } = useAuth();
  const decodedCode = decodeURIComponent(code).trim().toUpperCase();
  const [passport, setPassport] = useState<PublicPassportDTO | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Suspected origin mismatch');
  const [reportDetails, setReportDetails] = useState('');
  const [reportStatus, setReportStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      fetchPublicPassport(decodedCode).catch(() => null),
      generateBatchQrDataUrl(decodedCode).catch(() => null),
    ])
      .then(([docData, qr]) => {
        if (cancelled) return;
        setPassport(docData);
        setQrDataUrl(qr);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load passport.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [decodedCode]);

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passport || reportDetails.trim().length < 5) return;
    try {
      await submitReport({
        reporterUid: firebaseUser?.uid,
        entityType: 'passport',
        entityId: passport.publicCode,
        reason: reportReason,
        details: reportDetails,
      });
      setReportStatus(
        lang === 'hi'
          ? 'आपकी रिपोर्ट दर्ज हो गई है। समीक्षा टीम इसे देखेगी।'
          : 'Report submitted for reviewer inspection.',
      );
      setReportDetails('');
      setReportOpen(false);
    } catch {
      setReportStatus(
        lang === 'hi' ? 'रिपोर्ट भेजने में समस्या आई।' : 'Could not submit report right now.',
      );
    }
  };

  const overallState = passport
    ? classifyPassportVerification(passport.verificationLabels, passport.status || 'active')
    : 'not_verified';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-10 space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
        <Link to="/" className="hover:text-[#1E2852] transition-colors">
          {t.breadcrumbHome}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="text-[#1F1B18] font-medium tabular-nums">{decodedCode}</span>
      </nav>

      {loading ? (
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-10 space-y-4" aria-busy="true">
          <div className="h-8 w-64 bg-[#ECE4D6] animate-pulse mx-auto" />
          <div className="w-48 h-48 bg-[#ECE4D6] animate-pulse mx-auto" />
        </div>
      ) : error ? (
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center">
          <StatusText tone="error" label={error} className="justify-center" />
        </div>
      ) : !passport ? (
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'डिजिटल पासपोर्ट नहीं मिला' : 'Product passport not found'}
          </h1>
          <p className="text-[15px] text-[#635A50] max-w-md mx-auto">
            {lang === 'hi'
              ? `कोड ${decodedCode} का कोई सार्वजनिक पासपोर्ट नहीं मिला।`
              : `No public product passport matched ${decodedCode}. Please verify the QR code.`}
          </p>
          <Link
            to="/products"
            className="min-h-[48px] px-5 border border-[#1E2852] text-[#1E2852] text-sm font-medium inline-flex items-center gap-2 rounded-sm"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.sectionViewAll}</span>
          </Link>
        </div>
      ) : (
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-10 space-y-8">
          {overallState === 'revoked' && (
            <div className="bg-[#FAF0EE] border-2 border-[#9E2F26] p-4 flex items-start gap-3">
              <Ban className="w-5 h-5 text-[#9E2F26] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-semibold text-[#9E2F26]">
                  {lang === 'hi' ? 'यह पासपोर्ट रद्द कर दिया गया है' : 'This Product Passport Has Been Revoked'}
                </p>
                <p className="text-xs text-[#635A50] mt-0.5">
                  {passport.verificationScopeNote ||
                    (lang === 'hi'
                      ? 'समीक्षा के बाद यह रिकॉर्ड अमान्य चिह्नित किया गया है।'
                      : 'A platform reviewer has revoked this passport. Do not rely on this QR for authenticity claims.')}
                </p>
              </div>
            </div>
          )}

          {overallState === 'partially_verified' && (
            <div className="bg-[#FDF8EC] border border-[#9A7434] p-4 text-xs text-[#1F1B18]">
              <strong className="text-[#9A7434]">
                {lang === 'hi' ? 'आंशिक सत्यापन: ' : 'Partially verified: '}
              </strong>
              {lang === 'hi'
                ? 'कुछ जांच पूर्ण हो चुकी हैं, जबकि अन्य सत्यापन चरण अभी लंबित हैं।'
                : 'Some verification checks are complete while others remain pending review. Check each label individually below.'}
            </div>
          )}

          <div className="text-center space-y-2 border-b border-[#DDD2C0] pb-6">
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#9A7434]">
              {lang === 'hi'
                ? 'KalaSanskritiBazar · डिजिटल उत्पाद पासपोर्ट'
                : 'KalaSanskritiBazar · Digital Product Passport'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18]">
              {lang === 'hi' && passport.productNameHi ? passport.productNameHi : passport.productName}
            </h1>
            <p className="text-xs text-[#635A50] tabular-nums">
              {passport.publicCode} · {getBatchUrl(passport.publicCode)}
            </p>
            {passport.isSampleData && (
              <p className="text-xs font-medium text-[#9E4B32] uppercase tracking-[0.08em]">
                {t.sampleDataLabel}
              </p>
            )}
          </div>

          {passport.imageUrl && (
            <div className="max-w-sm mx-auto border border-[#DDD2C0] bg-[#ECE4D6] overflow-hidden">
              <img
                src={passport.imageUrl}
                alt={passport.productName}
                className="w-full h-56 object-cover"
              />
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center gap-8">
            {qrDataUrl && (
              <div className="text-center space-y-3 shrink-0">
                <img
                  src={qrDataUrl}
                  alt={`QR Code for passport ${passport.publicCode}`}
                  width={220}
                  height={220}
                  className="w-48 h-48 sm:w-52 sm:h-52 border border-[#DDD2C0] bg-[#FAF7F1] mx-auto"
                />
                <a
                  href={qrDataUrl}
                  download={`${passport.publicCode}.png`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E2852] border-b border-[#9A7434]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'QR डाउनलोड करें' : 'Download QR'}</span>
                </a>
              </div>
            )}

            <dl className="flex-1 w-full divide-y divide-[#ECE4D6] text-[15px]">
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'उत्पादक / व्यवसाय' : 'Producer / Business'}</dt>
                <dd className="font-medium text-[#1F1B18] text-right">
                  {passport.businessId ? (
                    <Link
                      to={`/business/${encodeURIComponent(passport.businessId)}`}
                      className="text-[#1E2852] border-b border-[#9A7434]"
                    >
                      {passport.businessPublicName}
                    </Link>
                  ) : (
                    passport.businessPublicName
                  )}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'मूल जिला व राज्य' : 'Origin'}</dt>
                <dd className="font-medium text-[#1F1B18] inline-flex items-center gap-1 text-right">
                  <MapPin className="w-3.5 h-3.5 text-[#9A7434]" aria-hidden="true" />
                  <span>
                    {getDistrictLabel(passport.originDistrict, lang, DISTRICT_HINDI_MAP)}, {passport.originState}
                  </span>
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'वर्गीकरण' : 'Classification'}</dt>
                <dd className="font-medium text-[#1F1B18] uppercase text-xs tracking-[0.08em]">
                  {passport.productTypes.join(' · ')}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'बैच / लॉट नंबर' : 'Batch / lot'}</dt>
                <dd className="font-medium text-[#1F1B18] tabular-nums">{passport.batchNumber}</dd>
              </div>
              {passport.giRegistrationRef && (
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-[#635A50]">{lang === 'hi' ? 'GI संदर्भ' : 'GI reference'}</dt>
                  <dd className="font-medium text-[#1F1B18] tabular-nums">{passport.giRegistrationRef}</dd>
                </div>
              )}
              {passport.verificationDate && (
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-[#635A50]">{lang === 'hi' ? 'समीक्षा तिथि' : 'Verification date'}</dt>
                  <dd className="font-medium text-[#1F1B18] tabular-nums">{passport.verificationDate}</dd>
                </div>
              )}
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'अंतिम अपडेट' : 'Last updated'}</dt>
                <dd className="font-medium text-[#1F1B18] tabular-nums">
                  {formatShortDate(passport.updatedAt, lang)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Distinct Verification Scope Labels */}
          <section className="space-y-3 border-t border-[#DDD2C0] pt-6">
            <h2 className="font-display text-xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'सत्यापन स्थिति और दायरा' : 'Verification status & scope'}
            </h2>
            <div className="flex flex-wrap gap-2">
              {passport.verificationLabels.map((lbl) => {
                const info = VERIFICATION_TEXT[lbl];
                return (
                  <span
                    key={lbl}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-sm ${
                      info.verified
                        ? 'border-[#2F6F4E]/40 text-[#2F6F4E] bg-[#2F6F4E]/5'
                        : 'border-[#9E4B32]/40 text-[#9E4B32] bg-[#9E4B32]/5'
                    }`}
                  >
                    {info.verified ? (
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{lang === 'hi' ? info.hi : info.en}</span>
                  </span>
                );
              })}
            </div>
            <p className="text-xs text-[#635A50] leading-relaxed">
              {passport.verificationScopeNote}
            </p>
            {passport.evidenceRefs && passport.evidenceRefs.length > 0 && (
              <p className="text-xs text-[#635A50]">
                {lang === 'hi'
                  ? `समीक्षित सार्वजनिक संदर्भ: ${passport.evidenceRefs.join(', ')}`
                  : `Reviewed public references: ${passport.evidenceRefs.join(', ')}`}
              </p>
            )}
          </section>

          {/* Append-only Sanitized Public Event Timeline */}
          <section className="space-y-3 border-t border-[#DDD2C0] pt-6">
            <h2 className="font-display text-xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'बैच घटना समयरेखा' : 'Batch event timeline'}
            </h2>
            {passport.events.length === 0 ? (
              <p className="text-sm text-[#635A50]">
                {lang === 'hi' ? 'अभी कोई अतिरिक्त घटना दर्ज नहीं हुई है।' : 'No additional production or dispatch events recorded yet.'}
              </p>
            ) : (
              <ol className="space-y-3 border-l-2 border-[#DDD2C0] pl-4">
                {passport.events.map((evt) => (
                  <li key={evt.id} className="space-y-0.5">
                    <p className="text-xs text-[#9A7434] font-semibold inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="capitalize">{evt.eventType.replace(/_/g, ' ')}</span> ·{' '}
                      <span className="tabular-nums">{formatShortDate(evt.createdAt, lang)}</span>
                    </p>
                    <p className="text-sm text-[#1F1B18]">{evt.description}</p>
                    <p className="text-xs text-[#635A50]">
                      {evt.actorLabel}
                      {evt.location ? ` · ${evt.location}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <div className="bg-[#ECE4D6]/60 border border-[#DDD2C0] p-4 flex items-start gap-3 text-xs text-[#635A50] leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#9A7434] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              {t.qrNote}{' '}
              {lang === 'hi'
                ? 'खरीदार का निजी डेटा, फ़ोन, ईमेल और ऑर्डर आईडी सार्वजनिक QR पृष्ठ पर कभी नहीं दिखाए जाते।'
                : 'Private buyer identifiers, order IDs, phone numbers, emails, and internal pricing are never exposed on this public page.'}
            </p>
          </div>

          <div className="border-t border-[#DDD2C0] pt-4">
            {reportStatus && (
              <p className="text-sm text-[#1E2852] font-medium mb-3 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#2F6F4E]" aria-hidden="true" />
                <span>{reportStatus}</span>
              </p>
            )}
            {!reportOpen ? (
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="min-h-[44px] px-4 border border-[#9E4B32] text-[#9E4B32] text-xs font-medium inline-flex items-center gap-2 rounded-sm cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'hi' ? 'किसी समस्या की रिपोर्ट करें' : 'Report an issue with this record'}</span>
              </button>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-3 bg-[#F6F1E7] border border-[#DDD2C0] p-4">
                <label className="block text-sm font-medium text-[#1F1B18]">
                  {lang === 'hi' ? 'कारण' : 'Reason'}
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="mt-1 w-full min-h-[44px] px-3 bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm text-sm"
                  >
                    <option value="Suspected origin mismatch">Suspected origin mismatch</option>
                    <option value="Misleading GI claim">Misleading GI claim</option>
                    <option value="Incorrect batch record">Incorrect batch record</option>
                    <option value="Other concern">Other concern</option>
                  </select>
                </label>
                <textarea
                  rows={3}
                  required
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder={lang === 'hi' ? 'समस्या का संक्षिप्त विवरण लिखें...' : 'Briefly describe the issue...'}
                  className="w-full p-3 bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 bg-[#9E4B32] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    {lang === 'hi' ? 'रिपोर्ट भेजें' : 'Submit report'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportOpen(false)}
                    className="min-h-[44px] px-4 border border-[#DDD2C0] text-xs font-medium rounded-sm cursor-pointer"
                  >
                    {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
