import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Download, ShieldAlert } from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useLanguage } from '../context/LanguageContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import {
  fetchBatchRecord,
  generateBatchQrDataUrl,
  getBatchUrl,
  type BatchRecord,
} from '../lib/batchService';
import { formatShortDate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { Link } from '../lib/router';
import type { CraftCategory } from '../types/catalog';

interface BatchRecordPageProps {
  code: string;
}

export function BatchRecordPage({ code }: BatchRecordPageProps) {
  const { lang, t } = useLanguage();
  const decodedCode = decodeURIComponent(code).trim().toUpperCase();
  const [record, setRecord] = useState<BatchRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      fetchBatchRecord(decodedCode).catch(() => null),
      generateBatchQrDataUrl(decodedCode).catch(() => null),
    ])
      .then(([batch, qr]) => {
        if (cancelled) return;
        setRecord(batch);
        setQrDataUrl(qr);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not read batch record.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [decodedCode]);

  const categoryLabel =
    record && record.category in t.categories
      ? t.categories[record.category as CraftCategory]
      : record?.category;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
        <Link to="/" className="hover:text-[#1E2852] transition-colors">
          {t.breadcrumbHome}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <Link to="/orders" className="hover:text-[#1E2852] transition-colors">
          {t.navMyOrders}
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
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-3">
          <StatusText tone="error" label={error} className="justify-center" />
        </div>
      ) : !record ? (
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-4">
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'बैच रिकॉर्ड नहीं मिला' : 'Batch record not found'}
          </h1>
          <p className="text-[15px] text-[#635A50] max-w-md mx-auto">
            {lang === 'hi'
              ? `कोड ${decodedCode} अभी डेटाबेस में नहीं मिला। कृपया कोड जांचें या अपने ऑर्डर पेज से QR बनाएँ।`
              : `No confirmed batch record matched ${decodedCode}. Check the code or confirm an accepted order in My Orders to create one.`}
          </p>
          <Link
            to="/orders"
            className="min-h-[48px] px-5 border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'hi' ? 'मेरे ऑर्डर पर वापस जाएँ' : 'Back to My Orders'}</span>
          </Link>
        </div>
      ) : (
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 sm:p-10 space-y-8">
          <div className="text-center space-y-2 border-b border-[#DDD2C0] pb-6">
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#9A7434]">
              {lang === 'hi' ? 'कलासंस्कृतिबाज़ार · बैच रिकॉर्ड' : 'KalasanskritiBazar · Batch Record'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18] tabular-nums">
              {record.code}
            </h1>
            <p className="text-xs text-[#635A50]">{getBatchUrl(record.code)}</p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-8">
            {qrDataUrl && (
              <div className="text-center space-y-3 shrink-0">
                <img
                  src={qrDataUrl}
                  alt={`QR Code for batch ${record.code}`}
                  width={220}
                  height={220}
                  className="w-48 h-48 sm:w-52 sm:h-52 border border-[#DDD2C0] bg-[#FAF7F1] mx-auto"
                />
                <a
                  href={qrDataUrl}
                  download={`${record.code}.png`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E2852] border-b border-[#9A7434]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'QR डाउनलोड करें' : 'Download QR'}</span>
                </a>
              </div>
            )}

            <dl className="flex-1 w-full divide-y divide-[#ECE4D6] text-[15px]">
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'ऑर्डर संदर्भ' : 'Order reference'}</dt>
                <dd className="font-medium text-[#1F1B18] tabular-nums text-right break-all">
                  {record.orderId}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{t.filterCategory}</dt>
                <dd className="font-medium text-[#1F1B18] text-right">{categoryLabel}</dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{t.filterDistrict}</dt>
                <dd className="font-medium text-[#1F1B18] text-right">
                  {getDistrictLabel(record.district, lang, DISTRICT_HINDI_MAP)}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'जारी तिथि' : 'Issued on'}</dt>
                <dd className="font-medium text-[#1F1B18] tabular-nums text-right">
                  {formatShortDate(record.createdAt, lang)}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#635A50]">{lang === 'hi' ? 'सत्यापन स्थिति' : 'Verification'}</dt>
                <dd className="font-medium text-[#9E4B32] text-right">{t.notYetVerified}</dd>
              </div>
            </dl>
          </div>

          <div className="bg-[#ECE4D6]/60 border border-[#DDD2C0] p-4 flex items-start gap-3 text-xs text-[#635A50] leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#9A7434] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              {t.qrNote} · {t.detailVerificationNote}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
