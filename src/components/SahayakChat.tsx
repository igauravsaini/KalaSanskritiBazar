import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mic,
  MicOff,
  Package,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getCraftPhotoFallback } from './CraftMedia';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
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
  ImageSearchResponse,
  OrderProposalPlan,
} from '../types/assistant';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string;
  steps?: AssistantStepBadge[];
  actions?: AssistantClientAction[];
  isError?: boolean;
  retryText?: string;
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

const SEARCH_LOAD_PHRASES_EN = [
  'Reading your request...',
  'Searching 42 UP GI districts...',
  'Checking artisan capacity & lead times...',
];

const SEARCH_LOAD_PHRASES_HI = [
  'आपका अनुरोध समझा जा रहा है...',
  '42 यूपी GI जिलों में खोज हो रही है...',
  'कारीगरों की क्षमता और समय देखा जा रहा है...',
];

export function SahayakChat() {
  const { lang, setLang, t } = useLanguage();
  const { firebaseUser } = useAuth();
  const { source } = useCatalog();
  const { navigate } = useRouter();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadStepIdx, setLoadStepIdx] = useState(0);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [submittingPlanKey, setSubmittingPlanKey] = useState<string | null>(null);
  const [savedPlans, setSavedPlans] = useState<Record<string, string>>({});
  const [planErrors, setPlanErrors] = useState<Record<string, string>>({});

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (!sending) {
      setLoadStepIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLoadStepIdx((prev) => (prev + 1) % 3);
    }, 1700);
    return () => window.clearInterval(timer);
  }, [sending]);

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
    async (rawText: string, options?: { isRetry?: boolean; replaceErrorId?: string }) => {
      const text = rawText.trim();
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
        };
        setMessages((prev) => [...prev, userMessage]);
        setInput('');
      }
      setSending(true);

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 16000);
      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            message: text,
            lang,
            history: historyPayload,
          }),
        });

        const data = (await response.json().catch(() => ({}))) as Partial<AssistantChatResponse>;

        if (!response.ok || !data.reply) {
          const errorText =
            lang === 'hi'
              ? data.errorHi || data.error || t.chatError
              : data.error || t.chatError;
          setMessages((prev) => [
            ...prev,
            {
              id: `e-${Date.now()}`,
              role: 'assistant',
              text: errorText,
              isError: true,
              retryText: text,
              retryable: data.retryable !== false,
            },
          ]);
          return;
        }

        const actions = Array.isArray(data.actions) ? data.actions : [];
        const steps = Array.isArray(data.steps) ? data.steps : [];

        for (const action of actions) {
          if (action.type === 'set_language') {
            setLang(action.lang);
          } else if (action.type === 'navigate') {
            navigate(action.url);
          }
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply || '',
            steps,
            actions,
          },
        ]);
      } catch (err) {
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: isAbort
              ? lang === 'hi'
                ? 'सहायक को जवाब देने में समय लग गया। कृपया दोबारा प्रयास करें।'
                : 'Sahayak took too long to respond. Please try again.'
              : t.chatError,
            isError: true,
            retryText: text,
            retryable: true,
          },
        ]);
      } finally {
        window.clearTimeout(timeoutId);
        setSending(false);
      }
    },
    [lang, messages, navigate, sending, setLang, t.chatError],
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

    const note = input.trim();
    setSending(true);
    setInput('');

    try {
      const compressed = await compressImageFile(file);
      setMessages((prev) => [
        ...prev,
        {
          id: `u-img-${Date.now()}`,
          role: 'user',
          text:
            note ||
            (lang === 'hi'
              ? 'इस फ़ोटो से मिलती-जुलती वस्तुएँ खोजो।'
              : 'Find matching crafts for this photo.'),
          imagePreview: compressed.previewDataUrl,
        },
      ]);

      const imgController = new AbortController();
      const imgTimeout = window.setTimeout(() => imgController.abort(), 22000);
      const response = await fetch('/api/search-by-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: imgController.signal,
        body: JSON.stringify({
          imageBase64: compressed.base64Data,
          mimeType: compressed.mimeType,
          lang,
          query: note || undefined,
        }),
      }).finally(() => window.clearTimeout(imgTimeout));

      const data = (await response.json().catch(() => ({}))) as Partial<ImageSearchResponse>;
      if (!response.ok || !data.identifiedItem) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-img-${Date.now()}`,
            role: 'assistant',
            text: data.error || t.chatError,
            isError: true,
          },
        ]);
        return;
      }

      const actions: AssistantClientAction[] = [
        {
          type: 'show_products',
          products: data.matches ?? [],
          filterUrl: data.filterUrl ?? '/products',
          totalMatched: (data.matches ?? []).length,
          sources: data.sources ?? [],
        },
      ];

      setMessages((prev) => [
        ...prev,
        {
          id: `a-img-${Date.now()}`,
          role: 'assistant',
          text: `${data.identifiedItem}\n\n${data.summary ?? ''}`.trim(),
          steps: [
            {
              tool: 'google_image_search',
              labelEn: `Photo match · ${(data.matches ?? []).length} catalog items`,
              labelHi: `फ़ोटो मिलान · ${(data.matches ?? []).length} शिल्प मिले`,
            },
          ],
          actions,
        },
      ]);
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-img-${Date.now()}`,
          role: 'assistant',
          text: isAbort
            ? lang === 'hi'
              ? 'फ़ोटो खोज में समय लग गया। कृपया दोबारा प्रयास करें।'
              : 'Image search took too long. Please try again.'
            : err instanceof Error
              ? err.message
              : t.chatError,
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const loadPhrases = lang === 'hi' ? SEARCH_LOAD_PHRASES_HI : SEARCH_LOAD_PHRASES_EN;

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
          className="fixed inset-x-3 bottom-20 top-14 md:inset-x-auto md:top-auto md:bottom-6 md:right-6 md:w-[430px] md:h-[620px] z-50 bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm flex flex-col overflow-hidden shadow-xl"
        >
          {/* Deep Heritage Indigo Header */}
          <div className="bg-[#1E2852] text-[#FAF7F1] px-4 py-3.5 flex items-center justify-between gap-2 shrink-0 border-b border-[#161E3E]">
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
                                    src={getCraftPhotoFallback(prod.category, prod.district, prod.imageUrl)}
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
                                    </span>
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
              </div>
            ))}

            {/* Calm, Easy Editorial AI Search Load Screen */}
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
                  <span>{loadPhrases[loadStepIdx]}</span>
                </div>
                <div className="h-[3px] w-full bg-[#ECE4D6] overflow-hidden">
                  <div className="h-full w-full ai-shimmer-bar" />
                </div>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="bg-[#FAF7F1] border-t border-[#DDD2C0] p-2.5 flex items-center gap-1.5 shrink-0"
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
              className="min-h-[46px] min-w-[42px] rounded-sm border border-[#DDD2C0] bg-[#FAF7F1] text-[#1E2852] hover:border-[#1E2852] disabled:opacity-50 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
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
              disabled={sending || !input.trim()}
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
