import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Package,
  QrCode,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { getCraftPhotoFallback } from '../components/CraftMedia';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { useSaved } from '../context/SavedContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import {
  acceptOrderAllocations,
  confirmOrderAndCreateBatch,
  generateBatchQrDataUrl,
} from '../lib/batchService';
import { formatInr, formatNumber, formatShortDate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { fetchUserOrders, type SavedOrderSummary } from '../lib/orderService';
import { Link, useRouter } from '../lib/router';

export function OrdersPage() {
  const { lang, t } = useLanguage();
  const { authReady, firebaseUser } = useAuth();
  const { products, producerById } = useCatalog();
  const { savedProducts, removeSaved, syncedToFirestore } = useSaved();
  const { navigate } = useRouter();

  const [orders, setOrders] = useState<SavedOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionOrderId, setActionOrderId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  const loadOrders = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchUserOrders(firebaseUser.uid);
      setOrders(list);
      // Pre-generate QR thumbnails for confirmed orders with batchCode
      const withBatch = list.filter((o) => Boolean(o.batchCode));
      if (withBatch.length > 0) {
        const entries = await Promise.all(
          withBatch.map(async (o) => {
            try {
              const dataUrl = await generateBatchQrDataUrl(o.batchCode!);
              return [o.batchCode!, dataUrl] as const;
            } catch {
              return null;
            }
          }),
        );
        const nextMap: Record<string, string> = {};
        for (const entry of entries) {
          if (entry) nextMap[entry[0]] = entry[1];
        }
        setQrMap((prev) => ({ ...prev, ...nextMap }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your orders.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    void loadOrders();
  }, [authReady, firebaseUser, loadOrders]);

  const productById = new Map(products.map((p) => [p.id, p]));

  const handleAcceptOrder = async (order: SavedOrderSummary) => {
    setActionError(null);
    setActionOrderId(order.id);
    try {
      await acceptOrderAllocations(order);
      await loadOrders();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not accept workshop allocations.');
    } finally {
      setActionOrderId(null);
    }
  };

  const handleConfirmOrder = async (order: SavedOrderSummary) => {
    if (!firebaseUser) return;
    setActionError(null);
    setActionOrderId(order.id);
    try {
      const firstAlloc = order.allocations[0];
      const primaryProduct = firstAlloc ? productById.get(firstAlloc.productId) : undefined;
      const batchCode = await confirmOrderAndCreateBatch(
        order,
        firebaseUser.uid,
        primaryProduct?.district,
      );
      const qrDataUrl = await generateBatchQrDataUrl(batchCode);
      setQrMap((prev) => ({ ...prev, [batchCode]: qrDataUrl }));
      await loadOrders();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not confirm order and create QR.');
    } finally {
      setActionOrderId(null);
    }
  };

  const handleQuickReorder = (order: SavedOrderSummary) => {
    const firstAlloc = order.allocations[0];
    const cat = order.category || 'brass';
    const qty = Math.max(1, order.totalQuantity);
    const mode = qty <= 10 ? 'retail' : 'bulk';
    const prodParam = firstAlloc ? `&product=${encodeURIComponent(firstAlloc.productId)}` : '';
    const cityParam = order.deliveryCity ? `&city=${encodeURIComponent(order.deliveryCity)}` : '';
    navigate(
      `/order?category=${encodeURIComponent(cat)}${prodParam}&quantity=${qty}&mode=${mode}${cityParam}`,
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-10">
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs uppercase tracking-[0.08em] text-[#635A50]">
        <Link to="/" className="hover:text-[#1E2852] transition-colors">
          {t.breadcrumbHome}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="text-[#1F1B18] font-medium">{t.navMyOrders}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#DDD2C0] pb-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'मेरे ऑर्डर और सहेजी सूची' : 'Orders & Saved List'}
          </h1>
          <p className="mt-1 text-[15px] text-[#635A50]">
            {lang === 'hi'
              ? 'अपने सहेजे शिल्प देखें, तुरंत दोबारा ऑर्डर करें, और पुष्ट ऑर्डर का बैच QR पाएँ।'
              : 'Track multi-workshop splits, quick-reorder past requests, and open scannable batch QR records.'}
          </p>
        </div>
        <Link
          to="/order"
          className="min-h-[48px] px-5 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <span>{lang === 'hi' ? 'नया ऑर्डर बनाएँ' : 'New Order'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      {/* Saved List Section (Firestore-synced when signed in) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#DDD2C0] pb-2.5">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#9E4B32]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi'
                ? `सहेजे गए शिल्प (${savedProducts.length})`
                : `Saved Crafts (${savedProducts.length})`}
            </h2>
          </div>
          <span className="text-xs text-[#635A50]">
            {firebaseUser && syncedToFirestore
              ? lang === 'hi'
                ? 'आपके खाते में सुरक्षित'
                : 'Synced to your account'
              : lang === 'hi'
                ? 'इस डिवाइस पर सहेजा गया'
                : 'Saved on this device'}
          </span>
        </div>

        {savedProducts.length === 0 ? (
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6 text-center space-y-2">
            <p className="text-[15px] text-[#635A50]">
              {lang === 'hi'
                ? 'अभी कोई शिल्प सहेजा नहीं गया है। किसी भी कार्ड पर बुकमार्क दबाकर यहाँ सहेजें।'
                : 'No crafts saved yet. Tap the bookmark icon on any craft card to keep it handy here.'}
            </p>
            <Link
              to="/products"
              className="inline-block text-sm font-medium text-[#1E2852] border-b border-[#9A7434] mt-1"
            >
              {lang === 'hi' ? 'शिल्प संग्रह देखें' : 'Browse catalog'}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedProducts.map((item) => {
              const title = lang === 'hi' ? item.nameHi : item.name;
              const districtLabel = getDistrictLabel(item.district, lang, DISTRICT_HINDI_MAP);
              return (
                <div
                  key={item.id}
                  className="bg-[#FAF7F1] border border-[#DDD2C0] p-3.5 flex flex-col gap-3"
                >
                  <div className="flex items-start gap-3">
                    <Link
                      to={`/products/${encodeURIComponent(item.id)}`}
                      className="w-16 h-14 bg-[#ECE4D6] border border-[#DDD2C0] overflow-hidden shrink-0"
                    >
                      <img
                        src={getCraftPhotoFallback(item.category, item.district, item.imageUrl)}
                        alt={title}
                        width={64}
                        height={56}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/products/${encodeURIComponent(item.id)}`}
                        className="font-display text-lg font-semibold text-[#1F1B18] hover:text-[#1E2852] leading-snug line-clamp-2"
                      >
                        {title}
                      </Link>
                      <p className="text-xs text-[#635A50] mt-0.5 tabular-nums">
                        {districtLabel} · {formatInr(item.priceInr)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-[#ECE4D6]">
                    <Link
                      to={`/order?category=${encodeURIComponent(item.category)}&product=${encodeURIComponent(item.id)}&mode=retail&quantity=2`}
                      className="flex-1 min-h-[38px] px-3 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-xs font-medium inline-flex items-center justify-center"
                    >
                      {lang === 'hi' ? 'ऑर्डर करें' : 'Order'}
                    </Link>
                    <button
                      type="button"
                      onClick={() => void removeSaved(item.id)}
                      aria-label={`Remove ${title}`}
                      className="min-h-[38px] min-w-[38px] border border-[#DDD2C0] text-[#635A50] hover:text-[#9E2F26] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bulk & Retail Orders Section */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#1F1B18] border-b border-[#DDD2C0] pb-2.5">
          {lang === 'hi' ? 'मेरे ऑर्डर' : 'My Orders'}
        </h2>

        {actionError && (
          <div className="bg-[#FAF0EE] border border-[#9E2F26] p-3.5">
            <StatusText tone="error" label={actionError} />
          </div>
        )}

        {!authReady || loading ? (
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 space-y-3" aria-busy="true">
            <div className="h-5 w-48 bg-[#ECE4D6] animate-pulse" />
            <div className="h-20 w-full bg-[#ECE4D6] animate-pulse" />
          </div>
        ) : !firebaseUser ? (
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-4">
            <p className="text-base text-[#1F1B18] font-medium">
              {lang === 'hi'
                ? 'अपने ऑर्डर और बैच QR रिकॉर्ड देखने के लिए कृपया लॉगिन करें।'
                : 'Please sign in to view your saved orders and generate batch QR records.'}
            </p>
            <Link
              to="/login"
              className="min-h-[48px] px-6 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center"
            >
              {t.navSignIn}
            </Link>
          </div>
        ) : error ? (
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-6">
            <StatusText tone="error" label={error} />
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-3">
            <p className="font-display text-2xl font-semibold text-[#1F1B18]">
              {lang === 'hi' ? 'अभी कोई ऑर्डर प्रस्ताव सेव नहीं है।' : 'No saved orders yet.'}
            </p>
            <p className="text-[15px] text-[#635A50]">
              {lang === 'hi'
                ? 'ऑर्डर पेज खोलें या सहायक AI से अपनी ज़रूरत बताएँ।'
                : 'Use the Order Builder or ask Sahayak AI to prepare your first multi-workshop split.'}
            </p>
            <Link
              to="/order"
              className="mt-2 min-h-[48px] px-6 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center"
            >
              {lang === 'hi' ? 'ऑर्डर शुरू करें' : 'Start an order'}
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => {
              const busyThis = actionOrderId === order.id;
              const tone =
                order.status === 'confirmed' || order.status === 'accepted'
                  ? 'success'
                  : order.status === 'cancelled'
                    ? 'error'
                    : 'warning';
              const statusLabel =
                order.status === 'proposed'
                  ? lang === 'hi'
                    ? 'प्रस्तावित (कारीगर स्वीकृति प्रतीक्षित)'
                    : 'Proposed (Awaiting workshop acceptance)'
                  : order.status === 'accepted'
                    ? lang === 'hi'
                      ? 'स्वीकृत (पुष्टि एवं QR के लिए तैयार)'
                      : 'Accepted (Ready to confirm & generate QR)'
                    : order.status === 'confirmed'
                      ? lang === 'hi'
                        ? 'पुष्ट · बैच QR तैयार'
                        : 'Confirmed · Batch QR ready'
                      : lang === 'hi'
                        ? 'रद्द'
                        : 'Cancelled';

              const qrDataUrl = order.batchCode ? qrMap[order.batchCode] : undefined;

              return (
                <div
                  key={order.id}
                  className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECE4D6] pb-3.5">
                    <div>
                      <StatusText tone={tone} label={statusLabel} />
                      <p className="mt-1 font-display text-2xl font-semibold text-[#1F1B18]">
                        {order.rawText || `${formatNumber(order.totalQuantity)} units`}
                      </p>
                      <p className="text-xs text-[#635A50] mt-0.5 tabular-nums">
                        Ref: {order.id}
                        {order.deliveryCity ? ` · ${order.deliveryCity}` : ''}
                        {order.neededBy
                          ? ` · ${lang === 'hi' ? 'लक्ष्य तिथि' : 'Needed by'} ${formatShortDate(order.neededBy, lang)}`
                          : ''}
                      </p>
                    </div>
                    <div className="text-left sm:text-right tabular-nums">
                      <p className="font-display text-2xl font-semibold text-[#1F1B18]">
                        {formatInr(order.totalInr)}
                      </p>
                      <p className="text-xs text-[#635A50]">
                        {formatNumber(order.totalQuantity)} {lang === 'hi' ? 'नग' : 'pieces'}
                      </p>
                    </div>
                  </div>

                  {/* Workshop Allocations */}
                  <div className="divide-y divide-[#ECE4D6]">
                    {order.allocations.map((alloc) => {
                      const product = productById.get(alloc.productId);
                      const producer = producerById.get(alloc.producerId);
                      return (
                        <div
                          key={alloc.id}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Package className="w-4 h-4 text-[#9A7434] shrink-0" aria-hidden="true" />
                            <span className="font-medium text-[#1F1B18] truncate">
                              {product
                                ? lang === 'hi'
                                  ? product.nameHi
                                  : product.name
                                : alloc.productId}
                            </span>
                            <span className="text-xs text-[#635A50]">
                              (
                              {producer
                                ? lang === 'hi'
                                  ? producer.nameHi
                                  : producer.name
                                : alloc.producerId}
                              )
                            </span>
                          </div>
                          <span className="text-sm font-semibold text-[#1F1B18] tabular-nums">
                            {formatNumber(alloc.quantity)} × {formatInr(alloc.unitPriceInr)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Batch QR Panel when Confirmed */}
                  {order.status === 'confirmed' && order.batchCode && (
                    <div className="bg-[#F6F1E7] border border-[#DDD2C0] p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt={`Batch QR ${order.batchCode}`}
                          width={104}
                          height={104}
                          className="w-26 h-26 border border-[#DDD2C0] bg-[#FAF7F1] shrink-0"
                        />
                      ) : (
                        <div className="w-24 h-24 bg-[#ECE4D6] border border-[#DDD2C0] inline-flex items-center justify-center shrink-0">
                          <QrCode className="w-8 h-8 text-[#1E2852]" aria-hidden="true" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#9A7434]">
                          {lang === 'hi' ? 'बैच QR रिकॉर्ड' : 'Batch QR Record'}
                        </p>
                        <p className="font-display text-xl font-semibold text-[#1F1B18] tabular-nums">
                          {order.batchCode}
                        </p>
                        <p className="text-xs text-[#635A50] leading-relaxed">
                          {t.notYetVerified} · {t.qrNote}
                        </p>
                        <Link
                          to={`/p/${encodeURIComponent(order.batchCode)}`}
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1E2852] border-b border-[#9A7434] mt-1"
                        >
                          <span>
                            {lang === 'hi' ? 'बैच रिकॉर्ड पेज खोलें' : 'Open Batch Record'}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Workflow & Quick Reorder Actions */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#ECE4D6]">
                    {order.status === 'proposed' && (
                      <button
                        type="button"
                        disabled={busyThis}
                        onClick={() => void handleAcceptOrder(order)}
                        className="min-h-[48px] px-4 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] disabled:opacity-50 text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {busyThis ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {lang === 'hi'
                            ? 'सभी कार्यशालाएँ स्वीकार करें (डेमो)'
                            : 'Accept Workshop Splits (Demo)'}
                        </span>
                      </button>
                    )}

                    {order.status === 'accepted' && (
                      <button
                        type="button"
                        disabled={busyThis}
                        onClick={() => void handleConfirmOrder(order)}
                        className="min-h-[48px] px-4 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] disabled:opacity-50 text-[#FAF7F1] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {busyThis ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <QrCode className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {lang === 'hi'
                            ? 'ऑर्डर पुष्ट करें और QR बनाएँ'
                            : 'Confirm Order & Create QR'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleQuickReorder(order)}
                      className="min-h-[48px] px-4 rounded-sm border border-[#1E2852] text-[#1E2852] hover:bg-[#ECE4D6] text-sm font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>{lang === 'hi' ? 'फिर से ऑर्डर करें' : 'Quick Reorder'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
