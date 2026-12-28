import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Layers,
  Loader2,
  Minus,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useMultiSupplierCart } from '../context/MultiSupplierCartContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatInr } from '../lib/format';
import { getCategoryLabel, getDistrictLabel } from '../lib/i18n';
import { createRequirement, inviteSuppliersToRequirement } from '../lib/marketplaceService';
import { getFutureIsoDate } from '../lib/orderMatcher';
import { Link, useRouter } from '../lib/router';
import { StatusText } from './StatusText';

interface MultiSupplierDraftPanelProps {
  variant?: 'inline' | 'drawer';
  onSubmitted?: (requirementId: string) => void;
}

export function MultiSupplierDraftPanel({
  variant = 'inline',
  onSubmitted,
}: MultiSupplierDraftPanelProps) {
  const { lang } = useLanguage();
  const { firebaseUser } = useAuth();
  const { summary, isOpen, setOpen, updateQuantity, removeProduct, clearDraft } =
    useMultiSupplierCart();
  const { navigate } = useRouter();

  const [deliveryCity, setDeliveryCity] = useState('Lucknow');
  const [neededBy, setNeededBy] = useState(getFutureIsoDate(21));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (variant === 'drawer' && !isOpen) return null;

  const handleSubmitMultiSupplierRfq = async () => {
    if (summary.groups.length === 0) return;
    if (!firebaseUser) {
      setOpen(false);
      navigate('/login/buyer');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const primaryCategory = summary.distinctCategories[0] || 'brass';
      const linesSummary = summary.groups
        .map(
          (g) =>
            `${g.businessName} (${g.district}): ` +
            g.items.map((it) => `${it.quantity}x ${it.name}`).join(', '),
        )
        .join(' | ');

      const rawText = [
        `Multi-Supplier Draft (${summary.supplierCount} businesses, ${summary.totalQuantity} pcs, est. ₹${summary.totalInr}).`,
        linesSummary,
        note.trim() ? `Buyer note: ${note.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const reqId = await createRequirement({
        buyerUid: firebaseUser.uid,
        rawText,
        category: primaryCategory,
        specifications: linesSummary.slice(0, 600),
        quantity: summary.totalQuantity,
        budgetInr: summary.totalInr,
        preferredDistrict: summary.groups[0]?.district,
        deliveryCity: deliveryCity.trim() || 'Lucknow',
        neededBy,
        visibility: 'invited',
      });

      const liveGroups = summary.groups.filter((g) => g.isLiveListing && g.supplierOwnerUid);
      let invitedCount = 0;
      if (liveGroups.length > 0) {
        invitedCount = await inviteSuppliersToRequirement({
          requirement: {
            id: reqId,
            buyerUid: firebaseUser.uid,
            rawText,
            category: primaryCategory,
            quantity: summary.totalQuantity,
            budgetInr: summary.totalInr,
            deliveryCity: deliveryCity.trim() || 'Lucknow',
            neededBy,
            visibility: 'invited',
            status: 'open',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          suppliers: liveGroups.map((g) => ({
            businessId: g.businessId,
            ownerUid: g.supplierOwnerUid!,
            businessName: g.businessName,
          })),
          note: note.trim() || `${summary.totalQuantity} pcs across ${summary.supplierCount} suppliers`,
        });
      }

      clearDraft();
      setNotice(
        invitedCount > 0
          ? lang === 'hi'
            ? `संयुक्त RFQ (${reqId}) बनाया गया और ${invitedCount} लाइव आपूर्तिकर्ताओं को आमंत्रण भेजा गया।`
            : `Unified RFQ created (${reqId}) and sent to ${invitedCount} live business supplier(s).`
          : lang === 'hi'
            ? `ड्राफ्ट RFQ (${reqId}) सहेजा गया। सैंपल वस्तुओं के लिए आप /order में विभाजन देख सकते हैं।`
            : `Unified RFQ draft saved (${reqId}). Sample directory items are marked clearly and do not send external notifications.`,
      );
      if (onSubmitted) onSubmitted(reqId);
      else navigate(`/requirements/${reqId}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit multi-supplier RFQ.');
    } finally {
      setBusy(false);
    }
  };

  const content = (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 border-b border-[#DDD2C0] pb-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'hi' ? 'बहु-आपूर्तिकर्ता ड्राफ्ट' : 'Multi-Supplier RFQ Draft'}</span>
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#1F1B18] mt-0.5 tabular-nums">
            {summary.supplierCount} {lang === 'hi' ? 'व्यवसाय' : 'businesses'} · {summary.totalQuantity}{' '}
            {lang === 'hi' ? 'नग' : 'pcs'}
          </h2>
        </div>
        {variant === 'drawer' && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={lang === 'hi' ? 'ड्राफ्ट बंद करें' : 'Close draft'}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#1F1B18] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Mode badges */}
      {summary.lineCount > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {summary.splitSameCraftSuppliers && (
            <span className="px-2.5 py-1 border border-[#1E2852] bg-[#FAF7F1] text-[#1E2852] font-medium">
              {lang === 'hi' ? 'एक शिल्प · कई उत्पादक विभाजन' : 'Same craft split across suppliers'}
            </span>
          )}
          {summary.multiCraftOrder && (
            <span className="px-2.5 py-1 border border-[#9A7434] bg-[#FAF7F1] text-[#1F1B18] font-medium">
              {lang === 'hi'
                ? `${summary.distinctCategories.length} अलग-अलग शिल्प`
                : `${summary.distinctCategories.length} different crafts combined`}
            </span>
          )}
          {summary.hasSampleItems && (
            <span className="px-2.5 py-1 border border-[#DDD2C0] bg-[#ECE4D6] text-[#635A50]">
              {lang === 'hi' ? 'सैंपल आइटम शामिल' : 'Includes sample directory items'}
            </span>
          )}
        </div>
      )}

      {errorMsg && <StatusText tone="error" label={errorMsg} />}
      {notice && <StatusText tone="success" label={notice} />}

      {summary.groups.length === 0 ? (
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 text-sm text-[#635A50] space-y-2">
          <p>
            {lang === 'hi'
              ? 'अभी कोई आइटम नहीं जोड़ा गया है। एक ही शिल्प कई कारीगरों में बाँटने या अलग-अलग शिल्प जोड़ने के लिए किसी भी उत्पाद कार्ड पर "+ ड्राफ्ट" दबाएँ।'
              : 'Your draft is empty. Click "+ Draft" on any product card to split the same craft across multiple producers or mix different crafts from different UP businesses.'}
          </p>
          <Link
            to="/products"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1.5 text-[#1E2852] font-semibold hover:underline"
          >
            <span>{lang === 'hi' ? 'UP शिल्प देखें' : 'Browse UP crafts'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          {/* Per-supplier grouped cards */}
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-0.5">
            {summary.groups.map((group) => (
              <div key={group.businessId} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#ECE4D6] pb-2">
                  <div className="min-w-0">
                    <Link
                      to={`/business/${encodeURIComponent(group.businessId)}`}
                      onClick={() => setOpen(false)}
                      className="font-semibold text-sm text-[#1E2852] hover:underline truncate block"
                    >
                      {group.businessName}
                    </Link>
                    <p className="text-xs text-[#635A50]">
                      {getDistrictLabel(group.district, lang, DISTRICT_HINDI_MAP)} ·{' '}
                      {group.categories.map((c) => getCategoryLabel(c, lang)).join(', ')} ·{' '}
                      {group.isLiveListing
                        ? (lang === 'hi' ? 'लाइव व्यवसाय' : 'Live supplier')
                        : (lang === 'hi' ? 'सैंपल' : 'Sample')}
                    </p>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <p className="text-sm font-semibold text-[#1F1B18]">{formatInr(group.subtotalInr)}</p>
                    <p className="text-[11px] text-[#635A50]">
                      {group.totalQuantity} pcs · ≤{group.maxLeadDays}d
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {group.items.map((item) => (
                    <div
                      key={item.productId}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[#1F1B18] truncate">
                          {lang === 'hi' ? item.nameHi : item.name}
                        </p>
                        <p className="text-[#635A50] tabular-nums">
                          {formatInr(item.unitPriceInr)}/pc · MOQ {item.moq}
                        </p>
                      </div>
                      <div className="inline-flex items-center border border-[#DDD2C0] bg-[#F6F1E7] shrink-0">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          className="min-h-[36px] min-w-[34px] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) => updateQuantity(item.productId, Number(e.target.value))}
                          aria-label="Quantity"
                          className="w-12 text-center bg-transparent text-xs font-semibold tabular-nums focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          className="min-h-[36px] min-w-[34px] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeProduct(item.productId)}
                        aria-label="Remove item"
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[#635A50] hover:text-[#9E2F26] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Unified Summary & Submit */}
          <div className="bg-[#FAF7F1] border border-[#1E2852] p-4 space-y-3">
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums border-b border-[#ECE4D6] pb-3">
              <div>
                <span className="text-[#635A50] block">{lang === 'hi' ? 'कुल मात्रा' : 'Total Qty'}</span>
                <span className="font-semibold text-[#1F1B18]">{summary.totalQuantity} pcs</span>
              </div>
              <div>
                <span className="text-[#635A50] block">{lang === 'hi' ? 'अधिकतम समय' : 'Max Lead'}</span>
                <span className="font-semibold text-[#1F1B18]">{summary.maxLeadDays}d</span>
              </div>
              <div>
                <span className="text-[#635A50] block">{lang === 'hi' ? 'कुल अनुमान' : 'Est. Total'}</span>
                <span className="font-semibold text-[#1E2852]">{formatInr(summary.totalInr)}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#1F1B18] mb-1">
                  {lang === 'hi' ? 'डिलीवरी शहर' : 'Delivery City'}
                </label>
                <input
                  type="text"
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  className="w-full min-h-[42px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#1F1B18] mb-1">
                  {lang === 'hi' ? 'आवश्यक तिथि' : 'Needed By'}
                </label>
                <input
                  type="date"
                  value={neededBy}
                  onChange={(e) => setNeededBy(e.target.value)}
                  className="w-full min-h-[42px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm tabular-nums"
                />
              </div>
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'पैकेजिंग या बैच के लिए संदेश (वैकल्पिक)'
                  : 'Optional note for packaging, finish, or batching'
              }
              className="w-full min-h-[42px] px-3 border border-[#DDD2C0] bg-[#FAF7F1] text-sm"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSubmitMultiSupplierRfq()}
                className="flex-1 min-h-[48px] px-4 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-semibold inline-flex items-center justify-center gap-2 rounded-sm cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : firebaseUser ? (
                  <Send className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {firebaseUser
                    ? lang === 'hi'
                      ? 'संयुक्त RFQ ड्राफ्ट भेजें'
                      : 'Submit Unified RFQ Draft'
                    : lang === 'hi'
                      ? 'RFQ भेजने के लिए खरीदार लॉगिन'
                      : 'Buyer Sign In to Submit RFQ'}
                </span>
              </button>
              <button
                type="button"
                onClick={clearDraft}
                className="min-h-[48px] px-3 border border-[#DDD2C0] text-xs font-medium text-[#635A50] hover:text-[#9E2F26] rounded-sm cursor-pointer"
              >
                {lang === 'hi' ? 'साफ़ करें' : 'Clear'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );

  if (variant === 'drawer') {
    return (
      <div
        className="fixed inset-0 z-50 flex justify-end"
        role="dialog"
        aria-modal="true"
        aria-label="Multi-supplier draft"
      >
        <div
          className="fixed inset-0 bg-[#1F1B18]/45"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
        <div className="relative z-10 w-[min(460px,95vw)] h-full bg-[#F6F1E7] border-l border-[#DDD2C0] p-5 overflow-y-auto">
          {content}
        </div>
      </div>
    );
  }

  return <div className="space-y-4">{content}</div>;
}
