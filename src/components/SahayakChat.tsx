import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Package,
  RotateCcw,
  Scale,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getCraftPhotoFallback } from './CraftMedia';
import { useAuth } from '../context/AuthContext';
import { useBuyMode } from '../context/BuyModeContext';
import { useCatalog } from '../context/CatalogContext';
import { useCompare } from '../context/CompareContext';
import { useLanguage } from '../context/LanguageContext';
import { useMultiSupplierCart } from '../context/MultiSupplierCartContext';
import { DISTRICT_HINDI_MAP } from '../data/upGiDirectory';
import { formatInr, formatNumber, formatShortDate } from '../lib/format';
import { getDistrictLabel } from '../lib/i18n';
import { compressImageFile } from '../lib/imageUtils';
import { saveOrderProposalToFirestore } from '../lib/orderService';
import { useRouter } from '../lib/router';
import type {
  AssistantChatResponse,
  AssistantClientAction,
  AssistantStepBadge,
  OrderProposalPlan,
  SahayakDraftItem,
  SahayakSuggestedRoute,
} from '../types/assistant';

type CompressedImage = Awaited<ReturnType<typeof compressImageFile>>;

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string;
  steps?: AssistantStepBadge[];
  actions?: AssistantClientAction[];
  compareIds?: string[];
  draftItems?: SahayakDraftItem[];
  suggestedRoutes?: SahayakSuggestedRoute[];
  isError?: boolean;
  retryText?: string;
  retryImage?: CompressedImage;
  retryable?: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export function openSahayakWithQuestion(question?: string): void {
  window.dispatchEvent(new CustomEvent('sahayak:open', { detail: { question } }));
}

function buildOrderPageUrl(plan: OrderProposalPlan): string {
  const qs = new URLSearchParams();
  qs.set('category', plan.category);
  qs.set('quantity', String(plan.quantity));
  qs.set('city', plan.deliveryCity);
  qs.set('neededBy', plan.neededBy);
  if (plan.productQuery) qs.set('productQuery', plan.productQuery);
  if (plan.preferredDistrict) qs.set('district', plan.preferredDistrict);
  if (plan.budgetInr) qs.set('budget', String(plan.budgetInr));
  if (plan.rawText) qs.set('rawText', plan.rawText.slice(0, 200));
  return `/order?${qs.toString()}`;
}

interface StatusEvent {
  step: string;
  labelEn: string;
  labelHi: string;
}

const DEFAULT_FALLBACK_STEPS: StatusEvent[] = [
  { step: 'checking_catalog', labelEn: 'Checking UP catalog...', labelHi: 'UP सूची जाँची जा रही है...' },
  { step: 'comparing_workshops', labelEn: 'Comparing workshops...', labelHi: 'कार्यशालाओं की तुलना हो रही है...' },
  { step: 'drafting_split', labelEn: 'Drafting split...', labelHi: 'बँटवारा तैयार किया जा रहा है...' },
];

export function SahayakChat() {
  const { lang, setLang, t } = useLanguage();
  const { firebaseUser } = useAuth();
  const { mode, setMode } = useBuyMode();
  const { source, products, producers } = useCatalog();
  const { compareIds: activeCompareIds, toggleItem, setOpen: setCompareOpen } = useCompare();
  const { addProduct } = useMultiSupplierCart();
  const { navigate } = useRouter();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<CompressedImage | null>(null);
  const [sending, setSending] = useState(false);
  const [liveStatus, setLiveStatus] = useState<StatusEvent | null>(null);
  const [loadStepIdx, setLoadStepIdx] = useState(0);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [submittingPlanKey, setSubmittingPlanKey] = useState<string | null>(null);
  const [savedPlans, setSavedPlans] = useState<Record<string, string>>({});
  const [planErrors, setPlanErrors] = useState<Record<string, string>>({});
  const [appliedCompareMsgIds, setAppliedCompareMsgIds] = useState<Record<string, boolean>>({});
  const [appliedDraftMsgIds, setAppliedDraftMsgIds] = useState<Record<string, boolean>>({});

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (!sending) {
      setLoadStepIdx(0);
      setLiveStatus(null);
      return;
    }
    const timer = window.setInterval(() => {
      setLoadStepIdx((prev) => (prev + 1) % DEFAULT_FALLBACK_STEPS.length);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [sending]);

  const handleApplyCompare = useCallback(
    (msgId: string, ids: string[]) => {
      for (const id of ids.slice(0, 3)) {
        if (!activeCompareIds.includes(id)) {
          toggleItem(id);
        }
      }
      setAppliedCompareMsgIds((prev) => ({ ...prev, [msgId]: true }));
      setCompareOpen(true);
    },
    [activeCompareIds, setCompareOpen, toggleItem],
  );

  const handleApplyDraftItems = useCallback(
    (msgId: string, draftItems: SahayakDraftItem[]) => {
      const productMap = new Map(products.map((p) => [p.id, p]));
      const producerMap = new Map(producers.map((p) => [p.id, p]));
      for (const item of draftItems) {
        const matchedProduct = productMap.get(item.productId);
        if (matchedProduct) {
          addProduct(matchedProduct, producerMap.get(matchedProduct.producerId), item.quantity);
        }
      }
      setAppliedDraftMsgIds((prev) => ({ ...prev, [msgId]: true }));
    },
    [addProduct, producers, products],
  );

  const handleSubmitPlan = useCallback(
    async (planKey: string, plan: OrderProposalPlan) => {
      setPlanErrors((prev) => {
        const next = { ...prev };
        delete next[planKey];
        return next;
      });

      if (!firebaseUser) {
        navigate('/login');
        setOpen(false);
        return;
      }

      if (source !== 'firestore') {
        setPlanErrors((prev) => ({
          ...prev,
          [planKey]:
            lang === 'hi'
              ? 'सेव करने से पहले पेज के ऊपर "नमूना सूची लोड करें" दबाएँ।'
              : 'Click "Load sample catalog" at the top of the page first to enable Firestore saving.',
        }));
        return;
      }

      setSubmittingPlanKey(planKey);
      try {
        const { orderId } = await saveOrderProposalToFirestore(plan, firebaseUser.uid);
        setSavedPlans((prev) => ({ ...prev, [planKey]: orderId }));
      } catch (err) {
        setPlanErrors((prev) => ({
          ...prev,
          [planKey]: err instanceof Error ? err.message : 'Could not save order proposal.',
        }));
      } finally {
        setSubmittingPlanKey(null);
      }
    },
    [firebaseUser, lang, navigate, source],
  );

  const sendQuestion = useCallback(
    async (
      rawText: string,
      options?: {
        isRetry?: boolean;
        replaceErrorId?: string;
        image?: CompressedImage | null;
        modeOverride?: 'retail' | 'bulk';
      },
    ) => {
      const imageToSend = options?.image !== undefined ? options.image : attachedImage;
      const text =
        rawText.trim() ||
        (imageToSend
          ? lang === 'hi'
            ? 'इस फ़ोटो से मिलते-जुलते UP शिल्प खोजो और विकल्प बताओ।'
            : 'Find matching UP crafts for this photo and suggest options.'
          : '');
      if (!text || sending) return;

      const isRetry = Boolean(options?.isRetry);
      const replaceErrorId = options?.replaceErrorId;

      const historyPayload = messages
        .filter((m) => !m.isError)
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      if (isRetry && replaceErrorId) {
        setMessages((prev) => prev.filter((m) => m.id !== replaceErrorId));
      } else {
        const userMessage: ChatMessage = {
          id: `u-${Date.now()}`,
          role: 'user',
          text,
          imagePreview: imageToSend?.previewDataUrl,
        };
        setMessages((prev) => [...prev, userMessage]);
        setInput('');
        setAttachedImage(null);
      }
      setSending(true);
      setLiveStatus(
        imageToSend
          ? {
              step: 'analyzing_photo',
              labelEn: 'Analyzing your craft photo...',
              labelHi: 'फ़ोटो का विश्लेषण हो रहा है...',
            }
          : DEFAULT_FALLBACK_STEPS[0],
      );

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 38000);

      const appendAssistantResult = (data: Partial<AssistantChatResponse>) => {
        const actions = Array.isArray(data.actions) ? data.actions : [];
        const steps = Array.isArray(data.steps) ? data.steps : [];
        const compareIds = Array.isArray(data.compareIds) ? data.compareIds : [];
        const draftItems = Array.isArray(data.draftItems) ? data.draftItems : [];
        const suggestedRoutes = Array.isArray(data.suggestedRoutes) ? data.suggestedRoutes : [];

        for (const action of actions) {
          if (action.type === 'set_language') {
            setLang(action.lang);
          } else if (action.type === 'navigate') {
            navigate(action.url);
          }
        }

        const headerPrefix = data.identifiedItem ? `${data.identifiedItem}\n\n` : '';
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: `${headerPrefix}${data.reply || ''}`.trim(),
            steps,
            actions,
            compareIds,
            draftItems,
            suggestedRoutes,
          },
        ]);
      };

      const appendError = (
        errorText: string,
        retryable = true,
      ) => {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: errorText,
            isError: true,
            retryText: text,
            retryImage: imageToSend ?? undefined,
            retryable,
          },
        ]);
      };

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream, application/json',
          },
          signal: controller.signal,
          body: JSON.stringify({
            message: text,
            lang,
            stream: true,
            preferredMode: options?.modeOverride ?? mode,
            history: historyPayload,
            ...(imageToSend
              ? {
                  imageBase64: imageToSend.base64Data,
                  mimeType: imageToSend.mimeType,
                }
              : {}),
          }),
        });

        const contentType = response.headers.get('content-type') || '';

        if (contentType.includes('text/event-stream') && response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let receivedTerminal = false;

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const blocks = buffer.split('\n\n');
            buffer = blocks.pop() ?? '';

            for (const block of blocks) {
              const eventMatch = block.match(/^event:\s*(.+)$/m);
              const dataMatch = block.match(/^data:\s*(.+)$/m);
              if (!eventMatch || !dataMatch) continue;
              const eventName = eventMatch[1].trim();
              let parsedData: Record<string, unknown> = {};
              try {
                parsedData = JSON.parse(dataMatch[1]) as Record<string, unknown>;
              } catch {
                continue;
              }
              if (eventName === 'status') {
                setLiveStatus({
                  step: String(parsedData.step || 'working'),
                  labelEn: String(parsedData.labelEn || 'Checking UP catalog...'),
                  labelHi: String(parsedData.labelHi || 'UP सूची जाँची जा रही है...'),
                });
              } else if (eventName === 'result') {
                receivedTerminal = true;
                appendAssistantResult(parsedData as Partial<AssistantChatResponse>);
              } else if (eventName === 'error') {
                receivedTerminal = true;
                const errText =
                  lang === 'hi'
                    ? String(parsedData.errorHi || parsedData.error || t.chatError)
                    : String(parsedData.error || t.chatError);
                appendError(errText, parsedData.retryable !== false);
              }
            }
          }

          if (!receivedTerminal) {
            appendError(t.chatError, true);
          }
          return;
        }

        const data = (await response.json().catch(() => ({}))) as Partial<AssistantChatResponse>;
        if (!response.ok || !data.reply) {
          const errorText =
            lang === 'hi'
              ? data.errorHi || data.error || t.chatError
              : data.error || t.chatError;
          appendError(errorText, data.retryable !== false);
          return;
        }
        appendAssistantResult(data);
      } catch (err) {
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        appendError(
          isAbort
            ? lang === 'hi'
              ? 'सहायक को जवाब देने में समय लग गया। कृपया दोबारा प्रयास करें।'
              : 'Sahayak took too long to respond. Please try again.'
            : t.chatError,
          true,
        );
      } finally {
        window.clearTimeout(timeoutId);
        setSending(false);
        setLiveStatus(null);
      }
    },
    [attachedImage, lang, messages, mode, navigate, sending, setLang, t.chatError],
  );

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ question?: string }>;
      setOpen(true);
      const q = custom.detail?.question?.trim();
      if (q) {
        void sendQuestion(q);
      }
    };
    window.addEventListener('sahayak:open', handler);
    return () => window.removeEventListener('sahayak:open', handler);
  }, [sendQuestion]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleToggleMic = () => {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new Ctor();
    recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendQuestion(input);
  };

  const handleImagePicked = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || sending) return;
    try {
      const compressed = await compressImageFile(file);
      setAttachedImage(compressed);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-img-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : t.chatError,
          isError: true,
          retryable: false,
        },
      ]);
    }
  };

  const activeStatusLabel = liveStatus
    ? lang === 'hi'
      ? liveStatus.labelHi
      : liveStatus.labelEn
    : lang === 'hi'
      ? DEFAULT_FALLBACK_STEPS[loadStepIdx].labelHi
      : DEFAULT_FALLBACK_STEPS[loadStepIdx].labelEn;

  const quickModeChips = [
    {
      id: 'retail',
      label: lang === 'hi' ? 'रिटेल (1–10)' : 'Retail (1–10)',
      onClick: () => {
        setMode('retail');
        void sendQuestion(
          lang === 'hi'
            ? 'रिटेल उपहार के लिए 5 नग बनारसी स्टोल या पीतल दीये दिखाओ'
            : 'Show retail gift options (1–10 pcs) for Banarasi stoles or brass diyas',
          { modeOverride: 'retail' },
        );
      },
    },
    {
      id: 'bulk',
      label: lang === 'hi' ? 'थोक (10+)' : 'Bulk (10+)',
      onClick: () => {
        setMode('bulk');
        void sendQuestion(
          lang === 'hi'
            ? 'लखनऊ के लिए 20 दिनों में 500 पीतल दीयों का थोक बँटवारा बनाओ'
            : 'Split a bulk order of 500 brass diyas for Lucknow within 20 days',
          { modeOverride: 'bulk' },
        );
      },
    },
    {
      id: 'compare',
      label: lang === 'hi' ? 'तुलना (3 तक)' : 'Compare (up to 3)',
      onClick: () =>
        void sendQuestion(
          lang === 'hi'
            ? 'वाराणसी या मुरादाबाद के शीर्ष 3 शिल्पों की कीमत, स्टॉक और समय की तुलना करो'
            : 'Compare top 3 UP brass or Banarasi options on price, ATP stock, and lead time',
        ),
    },
    {
      id: 'draft',
      label: lang === 'hi' ? 'मल्टी-सप्लायर ड्राफ्ट' : 'Multi-Supplier Draft',
      onClick: () =>
        void sendQuestion(
          lang === 'hi'
            ? 'मुरादाबाद पीतल (20 नग) और खुर्जा पॉटरी (20 नग) का मल्टी-सप्लायर ड्राफ्ट बनाओ'
            : 'Build a multi-supplier draft with 20 Moradabad brass items and 20 Khurja pottery items for Lucknow',
        ),
    },
  ];

  return (
    <>
      {/* Calm Floating Launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 min-h-[48px] px-4 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-sm tracking-wide font-medium border border-[#161E3E] inline-flex items-center gap-2 shadow-md cursor-pointer transition-colors"
          aria-label={t.chatFabLabel}
        >
          <Sparkles className="w-4 h-4 shrink-0 text-[#E09F24]" aria-hidden="true" />
          <span className="whitespace-nowrap">{t.chatFabLabel}</span>
        </button>
      )}

      {/* Editorial Sahayak Drawer */}
      {open && (
        <section
          aria-label={t.chatTitle}
          className="fixed inset-x-3 bottom-20 top-14 md:inset-x-auto md:top-auto md:bottom-6 md:right-6 md:w-[440px] md:h-[640px] z-50 bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm flex flex-col overflow-hidden shadow-xl"
        >
          {/* Deep Heritage Indigo Header */}
          <div className="bg-[#1E2852] text-[#FAF7F1] px-4 py-3 flex items-center justify-between gap-2 shrink-0 border-b border-[#161E3E]">
            <div className="min-w-0 flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 shrink-0 text-[#E09F24]" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="font-display text-xl font-semibold leading-tight truncate tracking-wide">
                  {t.chatTitle}
                </h2>
                <p className="text-[11px] text-[#FAF7F1]/80 truncate">{t.chatSubtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  aria-label={t.chatClear}
                  className="min-h-[38px] min-w-[38px] rounded-sm inline-flex items-center justify-center hover:bg-[#161E3E] text-[#FAF7F1] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.chatClose}
                className="min-h-[38px] min-w-[38px] rounded-sm inline-flex items-center justify-center hover:bg-[#161E3E] text-[#FAF7F1] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Messages & Action Cards */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#F6F1E7]">
            <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 text-[14px] text-[#1F1B18] leading-relaxed">
              {t.chatWelcome}
            </div>

            {messages.length === 0 && (
              <div className="divide-y divide-[#DDD2C0] border-y border-[#DDD2C0]">
                {t.chatQuickQuestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => void sendQuestion(question)}
                    className="w-full text-left min-h-[44px] py-2.5 px-1 text-sm font-medium text-[#1E2852] hover:text-[#9E4B32] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <span>{question}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#9A7434]" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className="space-y-2.5">
                <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[92%] rounded-sm px-3.5 py-2.5 text-[14px] leading-relaxed whitespace-pre-wrap break-words space-y-2 ${
                      msg.role === 'user'
                        ? 'bg-[#1E2852] text-[#FAF7F1]'
                        : msg.isError
                          ? 'bg-[#FAF0EE] border border-[#9E2F26] text-[#9E2F26]'
                          : 'bg-[#FAF7F1] border border-[#DDD2C0] text-[#1F1B18]'
                    }`}
                  >
                    {msg.steps && msg.steps.length > 0 && (
                      <div className="space-y-1 pb-2 border-b border-[#DDD2C0]">
                        {msg.steps.map((step, idx) => (
                          <div
                            key={`${msg.id}-step-${idx}`}
                            className="flex items-center gap-1.5 text-[11px] font-medium text-[#2A6345]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{lang === 'hi' ? step.labelHi : step.labelEn}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {msg.imagePreview && (
                      <img
                        src={msg.imagePreview}
                        alt={lang === 'hi' ? 'अपलोड की गई फ़ोटो' : 'Uploaded craft photo'}
                        className="w-full max-w-[200px] border border-[#FAF7F1]/30 object-cover"
                      />
                    )}
                    <div>{msg.text}</div>
                    {msg.isError && msg.retryable !== false && msg.retryText && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() =>
                            void sendQuestion(msg.retryText!, {
                              isRetry: true,
                              replaceErrorId: msg.id,
                              image: msg.retryImage ?? null,
                            })
                          }
                          className="min-h-[40px] px-3 rounded-sm border border-[#9E2F26] bg-[#FAF7F1] hover:bg-[#F3E2DF] disabled:opacity-50 text-[#9E2F26] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{lang === 'hi' ? 'पुनः प्रयास करें' : 'Retry'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Compare action bar when agent picked compareIds */}
                {msg.compareIds && msg.compareIds.length > 0 && (
                  <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-[#1F1B18] min-w-0">
                      <Scale className="w-4 h-4 text-[#1E2852] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">
                        {lang === 'hi'
                          ? `तुलना के लिए ${msg.compareIds.length} विकल्प तैयार`
                          : `${msg.compareIds.length} UP crafts ready to compare`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyCompare(msg.id, msg.compareIds!)}
                      className="min-h-[38px] px-3 border border-[#1E2852] bg-[#FAF7F1] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-[#1E2852] text-xs font-medium shrink-0 cursor-pointer transition-colors"
                    >
                      {appliedCompareMsgIds[msg.id]
                        ? lang === 'hi'
                          ? 'तुलना खुली'
                          : 'Opened'
                        : lang === 'hi'
                          ? 'तुलना खोलें'
                          : 'Compare now'}
                    </button>
                  </div>
                )}

                {/* Grounded Multi-Supplier Draft card */}
                {msg.draftItems && msg.draftItems.length > 0 && (
                  <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 border-b border-[#DDD2C0] pb-2">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1F1B18]">
                        <Layers className="w-4 h-4 text-[#1E2852] shrink-0" aria-hidden="true" />
                        <span>
                          {lang === 'hi' ? 'मल्टी-सप्लायर ड्राफ्ट' : 'Multi-Supplier Draft'}
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-[#1E2852] tabular-nums">
                        {formatInr(
                          msg.draftItems.reduce((sum, item) => sum + item.subtotalInr, 0),
                        )}
                      </span>
                    </div>
                    <div className="divide-y divide-[#DDD2C0]/70 max-h-40 overflow-y-auto">
                      {msg.draftItems.map((item) => (
                        <div
                          key={item.productId}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#1F1B18] truncate">
                              {lang === 'hi' ? item.nameHi : item.name}
                            </p>
                            <p className="text-[#635A50] truncate tabular-nums">
                              {getDistrictLabel(item.district, lang, DISTRICT_HINDI_MAP)} · ATP{' '}
                              {item.atp} · {item.leadDays}d
                            </p>
                          </div>
                          <span className="shrink-0 tabular-nums text-[#1F1B18] font-medium">
                            {formatNumber(item.quantity)} × {formatInr(item.unitPriceInr)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleApplyDraftItems(msg.id, msg.draftItems!)}
                        className="flex-1 min-h-[40px] px-3 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {appliedDraftMsgIds[msg.id] ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {lang === 'hi' ? 'ड्राफ्ट में जोड़ा गया' : 'Added to Draft'}
                            </span>
                          </>
                        ) : (
                          <span>
                            {lang === 'hi' ? 'ड्राफ्ट में जोड़ें' : 'Add all to Draft'}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!appliedDraftMsgIds[msg.id]) {
                            handleApplyDraftItems(msg.id, msg.draftItems!);
                          }
                          navigate('/buyer/dashboard?tab=draft');
                          setOpen(false);
                        }}
                        className="flex-1 min-h-[40px] px-3 border border-[#1E2852] text-[#1E2852] hover:bg-[#ECE4D6] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <span>
                          {lang === 'hi' ? 'ड्राफ्ट खोलें' : 'Open Draft'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Rich Interactive Action Cards */}
                {msg.actions &&
                  msg.actions.map((action, actionIdx) => {
                    if (action.type === 'show_links') {
                      if (action.links.length === 0) return null;
                      return (
                        <div
                          key={`${msg.id}-links-${actionIdx}`}
                          className="bg-[#FAF7F1] border border-[#DDD2C0] p-3 flex flex-wrap gap-2"
                        >
                          {action.links.map((link) => (
                            <button
                              key={link.url}
                              type="button"
                              onClick={() => {
                                navigate(link.url);
                                setOpen(false);
                              }}
                              className="flex-1 min-w-[140px] min-h-[44px] px-3 rounded-sm border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <span>{lang === 'hi' ? link.labelHi : link.labelEn}</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      );
                    }

                    if (action.type === 'show_products') {
                      if (action.products.length === 0) return null;
                      return (
                        <div
                          key={`${msg.id}-act-${actionIdx}`}
                          className="bg-[#FAF7F1] border border-[#DDD2C0] p-3 space-y-2.5"
                        >
                          <div className="divide-y divide-[#DDD2C0]/70">
                            {action.products.map((prod) => (
                              <div
                                key={prod.id}
                                className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3"
                              >
                                <div className="w-14 h-12 bg-[#ECE4D6] border border-[#DDD2C0] overflow-hidden shrink-0">
                                  <img
                                    src={getCraftPhotoFallback(
                                      prod.category,
                                      prod.district,
                                      prod.imageUrl,
                                    )}
                                    alt={lang === 'hi' ? prod.nameHi : prod.name}
                                    width={56}
                                    height={48}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="font-display text-base font-semibold text-[#1F1B18] leading-tight truncate">
                                    {lang === 'hi' ? prod.nameHi : prod.name}
                                  </p>
                                  <p className="text-xs text-[#635A50] truncate tabular-nums">
                                    {getDistrictLabel(prod.district, lang, DISTRICT_HINDI_MAP)}
                                    {prod.isGiLogo ? ` · ${t.giLogoLabel}` : ''} ·{' '}
                                    <span className="font-semibold text-[#1F1B18]">
                                      {formatInr(prod.priceInr)}
                                    </span>{' '}
                                    · {prod.leadDays}d
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate(`/products/${encodeURIComponent(prod.id)}`)
                                    }
                                    className="min-h-[34px] px-2.5 border border-[#DDD2C0] hover:border-[#1E2852] text-[#1F1B18] text-xs font-medium cursor-pointer transition-colors"
                                  >
                                    {lang === 'hi' ? 'देखें' : 'View'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate(
                                        `/order?category=${encodeURIComponent(prod.category)}&product=${encodeURIComponent(prod.id)}`,
                                      )
                                    }
                                    className="min-h-[34px] px-2.5 bg-[#1E2852] hover:bg-[#161E3E] text-[#FAF7F1] text-xs font-medium cursor-pointer transition-colors"
                                  >
                                    {lang === 'hi' ? 'ऑर्डर' : 'Order'}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          {action.sources && action.sources.length > 0 && (
                            <div className="pt-2 border-t border-[#DDD2C0] space-y-1">
                              <p className="text-[11px] font-medium text-[#635A50]">
                                {lang === 'hi' ? 'वेब स्रोत' : 'Sources'}
                              </p>
                              <ul className="space-y-1">
                                {action.sources.map((src) => (
                                  <li key={src.url}>
                                    <a
                                      href={src.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] text-[#1E2852] hover:underline break-all"
                                    >
                                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                      <span>{src.title || src.url}</span>
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {action.totalMatched > action.products.length && (
                            <button
                              type="button"
                              onClick={() => navigate(action.filterUrl)}
                              className="w-full min-h-[38px] border border-[#DDD2C0] hover:border-[#1E2852] text-xs font-medium text-[#1E2852] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <span>
                                {lang === 'hi'
                                  ? `सभी ${action.totalMatched} परिणाम देखें`
                                  : `View all ${action.totalMatched} matches`}
                              </span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    }

                    if (action.type === 'show_order_plan') {
                      const plan = action.plan;
                      const planKey = `${msg.id}-plan-${actionIdx}`;
                      const savedOrderId = savedPlans[planKey];
                      const planError = planErrors[planKey];
                      const isSaving = submittingPlanKey === planKey;

                      return (
                        <div
                          key={planKey}
                          className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2 border-b border-[#DDD2C0] pb-2.5">
                            <div>
                              <p className="font-display text-lg font-semibold text-[#1F1B18] leading-tight">
                                {lang === 'hi' ? 'थोक ऑर्डर प्रस्ताव' : 'Bulk Order Split'}
                              </p>
                              <p className="text-xs text-[#635A50] tabular-nums mt-0.5">
                                {plan.deliveryCity} · {formatShortDate(plan.neededBy, lang)} (
                                {plan.daysLeft}d)
                              </p>
                            </div>
                            <p className="font-display text-2xl font-semibold text-[#1E2852] tabular-nums">
                              {formatInr(plan.totalInr)}
                            </p>
                          </div>

                          {plan.shortfall > 0 ? (
                            <div className="flex items-start gap-2 text-xs text-[#9E2F26] bg-[#FAF0EE] border border-[#9E2F26]/40 p-2.5">
                              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>
                                {lang === 'hi'
                                  ? `${formatNumber(plan.shortfall)} नग कम हैं — मात्रा घटाएँ या तारीख बढ़ाएँ।`
                                  : `Shortfall of ${formatNumber(plan.shortfall)} units — reduce quantity or extend deadline.`}
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 text-xs font-medium text-[#2A6345]">
                              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>
                                {lang === 'hi'
                                  ? `${plan.allocations.length} कार्यशालाओं में ${formatNumber(plan.allocatedQuantity)} नग तैयार`
                                  : `${formatNumber(plan.allocatedQuantity)} units matched across ${plan.allocations.length} workshops`}
                              </span>
                            </div>
                          )}

                          {plan.overBudget && plan.budgetInr && (
                            <div className="flex items-center gap-1.5 text-xs font-medium text-[#9A7434]">
                              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>
                                {lang === 'hi'
                                  ? `बजट (${formatInr(plan.budgetInr)}) से अधिक`
                                  : `Exceeds ${formatInr(plan.budgetInr)} budget`}
                              </span>
                            </div>
                          )}

                          <div className="divide-y divide-[#DDD2C0]/70 max-h-40 overflow-y-auto">
                            {plan.allocations.map((line) => (
                              <div
                                key={line.productId}
                                className="py-2 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0 flex items-center gap-1.5">
                                  <Package
                                    className="w-3.5 h-3.5 text-[#9A7434] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate font-medium text-[#1F1B18]">
                                    {lang === 'hi' ? line.productNameHi : line.productName}
                                  </span>
                                </div>
                                <span className="shrink-0 tabular-nums text-[#635A50]">
                                  {formatNumber(line.quantity)} × {formatInr(line.unitPriceInr)}
                                </span>
                              </div>
                            ))}
                          </div>

                          {savedOrderId ? (
                            <div className="space-y-2 pt-1">
                              <p className="text-xs font-medium text-[#2A6345] flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>
                                  {lang === 'hi'
                                    ? `ऑर्डर सेव हो गया (${savedOrderId})`
                                    : `Proposal saved (${savedOrderId})`}
                                </span>
                              </p>
                              <button
                                type="button"
                                onClick={() => navigate('/orders')}
                                className="w-full min-h-[42px] border border-[#1E2852] text-[#1E2852] hover:bg-[#1E2852] hover:text-[#FAF7F1] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <span>{lang === 'hi' ? 'मेरे ऑर्डर देखें' : 'View My Orders'}</span>
                                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-2 pt-1">
                              {planError && (
                                <p className="text-xs text-[#9E2F26] break-words">{planError}</p>
                              )}
                              <div className="flex flex-wrap gap-2">
                                {plan.shortfall === 0 && plan.canPersistToFirestore && (
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => void handleSubmitPlan(planKey, plan)}
                                    className="flex-1 min-h-[42px] px-3 bg-[#1E2852] hover:bg-[#161E3E] disabled:opacity-50 text-[#FAF7F1] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    {isSaving && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                    )}
                                    <span>
                                      {!firebaseUser
                                        ? lang === 'hi'
                                          ? 'लॉगिन व सेव करें'
                                          : 'Sign in & Save'
                                        : lang === 'hi'
                                          ? 'प्रस्ताव सेव करें'
                                          : 'Submit Proposal'}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => navigate(buildOrderPageUrl(plan))}
                                  className="flex-1 min-h-[42px] px-3 border border-[#1E2852] text-[#1E2852] hover:bg-[#ECE4D6] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <span>
                                    {lang === 'hi' ? 'ऑर्डर पेज पर खोलें' : 'Open Order Page'}
                                  </span>
                                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    }

                    return null;
                  })}

                {/* Additional suggested pre-filled routes (skip duplicates already shown in show_links) */}
                {msg.suggestedRoutes &&
                  msg.suggestedRoutes.length > 0 &&
                  !msg.actions?.some((a) => a.type === 'show_links') && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.suggestedRoutes.slice(0, 3).map((route) => (
                        <button
                          key={route.url}
                          type="button"
                          onClick={() => {
                            navigate(route.url);
                            setOpen(false);
                          }}
                          className="min-h-[34px] px-2.5 border border-[#DDD2C0] bg-[#FAF7F1] hover:border-[#1E2852] text-[#1E2852] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <span>{lang === 'hi' ? route.labelHi : route.labelEn}</span>
                          <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  )}
              </div>
            ))}

            {/* Live Agent Step-Status Indicator */}
            {sending && (
              <div
                aria-live="polite"
                className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-3"
              >
                <div className="flex items-center gap-2.5 text-sm text-[#1E2852] font-medium">
                  <Sparkles
                    className="w-4 h-4 text-[#9A7434] animate-pulse shrink-0"
                    aria-hidden="true"
                  />
                  <span>{activeStatusLabel}</span>
                </div>
                <div className="h-[3px] w-full bg-[#ECE4D6] overflow-hidden">
                  <div className="h-full w-full ai-shimmer-bar" />
                </div>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Quick Action Strip (Retail, Bulk, Compare, Multi-Supplier Draft) */}
          <div className="bg-[#FAF7F1] border-t border-[#DDD2C0] px-2.5 pt-2 pb-1 flex items-center gap-1.5 overflow-x-auto shrink-0">
            {quickModeChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                disabled={sending}
                onClick={chip.onClick}
                className="shrink-0 min-h-[32px] px-2.5 border border-[#DDD2C0] hover:border-[#1E2852] bg-[#F6F1E7] text-[#1E2852] text-[11px] font-medium whitespace-nowrap disabled:opacity-50 cursor-pointer transition-colors"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Attached Photo Preview (supports Image + Order prompt in one turn) */}
          {attachedImage && (
            <div className="bg-[#FAF7F1] border-t border-[#DDD2C0]/60 px-2.5 py-2 flex items-center gap-2.5 shrink-0">
              <img
                src={attachedImage.previewDataUrl}
                alt={lang === 'hi' ? 'चयनित फ़ोटो' : 'Selected craft photo'}
                className="w-10 h-10 object-cover border border-[#DDD2C0]"
              />
              <span className="flex-1 min-w-0 text-xs text-[#635A50] truncate">
                {lang === 'hi'
                  ? 'फ़ोटो जुड़ी है — संदेश लिखें या सीधे भेजें'
                  : 'Photo attached — add order details or send'}
              </span>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                aria-label={lang === 'hi' ? 'फ़ोटो हटाएँ' : 'Remove photo'}
                className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-[#635A50] hover:text-[#9E2F26] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="bg-[#FAF7F1] border-t border-[#DDD2C0]/80 p-2.5 flex items-center gap-1.5 shrink-0"
          >
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleImagePicked(e)}
            />
            <label htmlFor="sahayak-input" className="sr-only">
              {t.chatPlaceholder}
            </label>
            <input
              id="sahayak-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.chatPlaceholder}
              maxLength={600}
              className="flex-1 min-w-0 min-h-[46px] px-3 rounded-sm border border-[#DDD2C0] bg-[#F6F1E7] text-[15px] text-[#1F1B18] placeholder:text-[#635A50] focus:outline-2 focus:outline-[#1E2852]"
            />

            <button
              type="button"
              disabled={sending}
              onClick={() => imageInputRef.current?.click()}
              aria-label={lang === 'hi' ? 'फ़ोटो से खोजें' : 'Search with image'}
              className={`min-h-[46px] min-w-[42px] rounded-sm border inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                attachedImage
                  ? 'border-[#1E2852] bg-[#ECE4D6] text-[#1E2852]'
                  : 'border-[#DDD2C0] bg-[#FAF7F1] text-[#1E2852] hover:border-[#1E2852]'
              }`}
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>

            {speechSupported && (
              <button
                type="button"
                onClick={handleToggleMic}
                aria-label={listening ? t.chatMicStop : t.chatMicStart}
                className={`min-h-[46px] min-w-[42px] rounded-sm border inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  listening
                    ? 'bg-[#9E2F26] border-[#9E2F26] text-white'
                    : 'bg-[#FAF7F1] border-[#DDD2C0] text-[#1E2852] hover:border-[#1E2852]'
                }`}
              >
                {listening ? (
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="submit"
              disabled={sending || (!input.trim() && !attachedImage)}
              aria-label={t.chatSend}
              className="min-h-[46px] min-w-[44px] px-3 rounded-sm bg-[#1E2852] hover:bg-[#161E3E] disabled:opacity-45 text-[#FAF7F1] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
