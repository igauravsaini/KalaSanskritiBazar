import { Database, Loader2 } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { StatusText } from './StatusText';

export function CatalogStatusBanner() {
  const { t } = useLanguage();
  const { source, seeding, seedNotice, seedError, seedDatabase } = useCatalog();

  // Keep live Firestore state completely calm and invisible in primary flow
  if (source === 'firestore') {
    if (seedNotice !== 'seeded') return null;
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
        <StatusText tone="success" label={t.seedSuccess} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
      <div className="bg-[#ECE4D6]/70 border border-[#DDD2C0] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs sm:text-sm font-medium text-[#1F1B18] flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-[#9A7434] shrink-0" aria-hidden="true" />
            <span>{source === 'preview' ? t.previewNoticeTitle : t.seedBannerTitle}</span>
          </p>
          {seedNotice === 'already_seeded' && (
            <StatusText tone="success" label={t.seedAlreadyDone} className="pt-0.5" />
          )}
          {seedError && (
            <StatusText tone="error" label={seedError} className="pt-0.5 break-words" />
          )}
        </div>

        <button
          type="button"
          onClick={() => void seedDatabase()}
          disabled={seeding}
          className="min-h-[38px] px-4 py-1.5 border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] disabled:opacity-60 text-xs uppercase tracking-wider font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          {seeding ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>{t.seedInProgress}</span>
            </>
          ) : (
            <span>{t.seedAction}</span>
          )}
        </button>
      </div>
    </div>
  );
}
