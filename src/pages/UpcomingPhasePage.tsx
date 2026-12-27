import { ArrowLeft, Info } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Link } from '../lib/router';

interface UpcomingPhasePageProps {
  variant: 'order' | 'orders' | 'producer' | 'batch';
  param?: string;
}

export function UpcomingPhasePage({ variant, param }: UpcomingPhasePageProps) {
  const { t } = useLanguage();

  const content = {
    order: { title: t.phaseOrderTitle, body: t.phaseOrderBody },
    orders: { title: t.phaseOrdersTitle, body: t.phaseOrdersBody },
    producer: { title: t.phaseProducerTitle, body: t.phaseProducerBody },
    batch: { title: t.phaseBatchTitle, body: t.phaseBatchBody },
  }[variant];

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-8">
      <div className="bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1E2852]">
          <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.phaseNotePrefix}</span>
        </div>

        <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">{content.title}</h1>
        <p className="text-base text-[#635A50] leading-relaxed">{content.body}</p>

        {param && (
          <p className="text-sm text-[#635A50] tabular-nums">
            Ref: {decodeURIComponent(param)}
          </p>
        )}

        {variant === 'batch' && (
          <p className="text-sm font-semibold text-[#1F1B18] pt-2 border-t border-[#ECE4D6]">
            {t.qrNote}
          </p>
        )}

        <div className="pt-2 flex flex-wrap gap-3">
          <Link
            to="/products"
            className="min-h-[48px] px-5 py-2.5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-base font-bold inline-flex items-center justify-center"
          >
            {t.heroSecondaryCta}
          </Link>
          <Link
            to="/"
            className="min-h-[48px] px-4 py-2.5 text-[#1E2852] font-semibold hover:underline inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.phaseOrderBack}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
