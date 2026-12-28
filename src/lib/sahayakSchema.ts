import { z } from 'zod';

/**
 * Pure Zod schemas & grounding helpers for the Sahayak multi-step agent.
 * Zero Firebase/browser imports so it runs safely inside Node 22 server.ts,
 * Vitest unit tests, and Vite client bundles.
 */

export const SAHAYAK_CATEGORIES = [
  'brass',
  'metal',
  'glass',
  'wood',
  'perfume',
  'pottery',
  'textile',
  'stone',
  'food',
  'music',
  'leather',
  'craft',
] as const;

export const sahayakCategorySchema = z.enum(SAHAYAK_CATEGORIES);

export const sahayakIntentSchema = z.enum([
  'search',
  'compare',
  'bulk_order',
  'multi_supplier_draft',
  'visual_search',
  'contact_policy',
  'navigate',
  'language_switch',
  'trending',
  'general_qa',
]);

export const sahayakFiltersSchema = z.object({
  query: z.string().max(120).optional(),
  district: z.string().max(64).optional(),
  category: sahayakCategorySchema.optional(),
  giLogoOnly: z.boolean().optional(),
  mode: z.enum(['retail', 'bulk']).optional(),
  maxPriceInr: z.number().finite().positive().max(10_000_000).optional(),
  maxLeadDays: z.number().finite().positive().max(365).optional(),
  sortBy: z.enum(['price_asc', 'price_desc', 'lead_asc', 'rating_desc']).optional(),
});

export const sahayakDraftItemSchema = z.object({
  productId: z.string().min(1).max(128),
  producerId: z.string().min(1).max(128),
  name: z.string().min(1).max(160),
  nameHi: z.string().min(1).max(160),
  district: z.string().min(1).max(64),
  category: sahayakCategorySchema,
  quantity: z.number().int().min(1).max(100_000),
  unitPriceInr: z.number().finite().min(0).max(10_000_000),
  subtotalInr: z.number().finite().min(0).max(1_000_000_000),
  leadDays: z.number().int().min(0).max(365),
  available: z.number().int().min(0).max(1_000_000),
  atp: z.number().int().min(0).max(1_000_000),
  imageUrl: z.string().max(600).optional(),
  isSampleData: z.boolean().optional(),
});

export const sahayakSuggestedRouteSchema = z.object({
  url: z.string().min(1).max(500),
  labelEn: z.string().min(1).max(100),
  labelHi: z.string().min(1).max(100),
});

export const sahayakAgentOutputSchema = z.object({
  reply: z.string().min(1).max(2000),
  intent: sahayakIntentSchema,
  filters: sahayakFiltersSchema.default({}),
  compareIds: z.array(z.string().min(1).max(128)).max(3).default([]),
  draftItems: z.array(sahayakDraftItemSchema).max(20).default([]),
  suggestedRoutes: z.array(sahayakSuggestedRouteSchema).max(8).default([]),
});

export type SahayakIntent = z.infer<typeof sahayakIntentSchema>;
export type SahayakFilters = z.infer<typeof sahayakFiltersSchema>;
export type SahayakDraftItem = z.infer<typeof sahayakDraftItemSchema>;
export type SahayakSuggestedRoute = z.infer<typeof sahayakSuggestedRouteSchema>;
export type SahayakAgentOutput = z.infer<typeof sahayakAgentOutputSchema>;

export interface AuthoritativeCatalogItem {
  id: string;
  producerId: string;
  name: string;
  nameHi: string;
  district: string;
  category: (typeof SAHAYAK_CATEGORIES)[number];
  priceInr: number;
  leadDays: number;
  available: number;
  availableToPromise?: number;
  imageUrl?: string;
  isSampleData?: boolean;
}

const ALLOWED_ROUTE_PREFIXES = [
  '/',
  '/products',
  '/trending',
  '/order',
  '/orders',
  '/producer',
  '/buyer/dashboard',
  '/seller/dashboard',
  '/requirements/new',
  '/business/',
  '/login',
];

export function isAllowedInternalRoute(rawUrl: string): boolean {
  if (!rawUrl || !rawUrl.startsWith('/') || rawUrl.startsWith('//')) return false;
  const pathname = rawUrl.split('?')[0].split('#')[0];
  if (pathname === '/') return true;
  return ALLOWED_ROUTE_PREFIXES.some(
    (prefix) =>
      prefix !== '/' &&
      (pathname === prefix || pathname.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`)),
  );
}

export interface HinglishNormalization {
  normalizedText: string;
  isHindiOrHinglish: boolean;
  hasOrderIntent: boolean;
  expandedTerms: string[];
  suggestedCategory?: (typeof SAHAYAK_CATEGORIES)[number];
  suggestedQuery?: string;
}

const HINGLISH_STOP_WORDS_RE =
  /\b(mujhe|mujhko|mere|meri|humein|hume|chahiye|chaiye|chahie|krne|karne|karna|kro|karo|kripya|hai|hain|h|lena|lene|batao|bataiye|dikhao|dikhaiye|dhundo|khojo|mil|milega|milegi|kitna|kitne|sasta|accha|achha|badiya|banwao|banao|bhai|yaar|dost|mein|me|ke|ka|ki|liye)\b/i;

const HINGLISH_SYNONYM_RULES: Array<{
  pattern: RegExp;
  terms: string[];
  category: (typeof SAHAYAK_CATEGORIES)[number];
  query?: string;
}> = [
  {
    pattern: /\b(lamp|lamps|deepak|deep|diya|diyas|batti|chirag|lantern|lanterns|lighting|aarti|jyot)\b|दीया|दीये|दीपक|लालटेन|लैंप/i,
    terms: ['diya', 'lantern', 'lamp', 'brass'],
    category: 'brass',
    query: 'diya',
  },
  {
    pattern: /\b(pital|peetal|brass|urli|bell|kalash|thali)\b|पीतल|उरली/i,
    terms: ['brass', 'urli', 'diya'],
    category: 'brass',
  },
  {
    pattern: /\b(saree|sari|banarsi|banarasi|stole|dupatta|kapda|silk|resham|chikan|chikankari|durrie|dari|carpet|kaleen)\b|साड़ी|बनारसी|चिकनकारी|कालीन/i,
    terms: ['silk', 'saree', 'stole', 'banarasi'],
    category: 'textile',
  },
  {
    pattern: /\b(pottery|mitti|matka|kulhad|kulhar|ceramic|khurja|vase|mug|cup|terracotta)\b|पॉटरी|मिट्टी|कुल्हड़|टेराकोटा/i,
    terms: ['pottery', 'kulhad', 'ceramic'],
    category: 'pottery',
  },
  {
    pattern: /\b(itr|ittar|attar|perfume|khushboo|sugandh|fragrance|scent|kannauj)\b|इत्र|अतर|सुगंध/i,
    terms: ['attar', 'perfume', 'kannauj'],
    category: 'perfume',
  },
  {
    pattern: /\b(kaanch|kanch|glass|bangle|bangles|chudi|chudiyan|jhoomar|beads|firozabad)\b|कांच|काँच|चूड़ी/i,
    terms: ['glass', 'lantern', 'bangle'],
    category: 'glass',
  },
  {
    pattern: /\b(lakdi|lakri|wood|wooden|tray|dabba|box|khilone|toys|saharanpur)\b|लकड़ी|खिलौने/i,
    terms: ['wood', 'tray', 'box'],
    category: 'wood',
  },
  {
    pattern: /\b(tala|tale|lock|locks|kainchi|scissors|chaku|metal|dhatu)\b|ताला|कैंची/i,
    terms: ['lock', 'metal'],
    category: 'metal',
  },
  {
    pattern: /\b(chawal|rice|kalanamak|aam|mango|hing|gur|jaggery|peda|barfi|imarti|mithai)\b|चावल|आम|हींग|गुड़|पेड़ा/i,
    terms: ['food', 'rice'],
    category: 'food',
  },
  {
    pattern: /\b(dholak|bansuri|flute|tabla|shehnai|baaja|music)\b|ढोलक|बाँसुरी|तबला/i,
    terms: ['dholak', 'bansuri', 'tabla'],
    category: 'music',
  },
  {
    pattern: /\b(joota|jooti|shoe|shoes|chamda|leather|belt|bag)\b|चमड़ा|जूता/i,
    terms: ['leather', 'shoe'],
    category: 'leather',
  },
];

/**
 * Normalizes Romanized Hindi / Hinglish craft requests (e.g. "MUJHE LAMP ORDER KRNE HAI")
 * into grounded search terms, order intent, and language preference hints.
 */
export function normalizeHinglishQuery(raw: string): HinglishNormalization {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  const normalizedText = cleaned
    .toLowerCase()
    .replace(/\bkrne\b|\bkarni\b|\bkrna\b/g, 'karne')
    .replace(/\bkrdo\b|\bkr\s*do\b|\bkro\b/g, 'karo')
    .replace(/\bchaiye\b|\bchahie\b|\bchahiye\b/g, 'chahiye')
    .replace(/\bbanarsi\b/g, 'banarasi')
    .replace(/\bpeetal\b|\bpital\b/g, 'brass')
    .replace(/\bdeepak\b|\bchirag\b|\blamps\b/g, 'lamp')
    .replace(/\bdiyas\b|\bdia\b/g, 'diya')
    .replace(/\bkhareedna\b|\bkharidna\b|\bkhareed\b|\bkharid\b/g, 'buy')
    .replace(/\bthok\b/g, 'bulk');

  const isDevanagari = /[\u0900-\u097f]/.test(cleaned);
  const isHindiOrHinglish = isDevanagari || HINGLISH_STOP_WORDS_RE.test(cleaned);
  const hasOrderIntent =
    /\b(order|buy|book|quote|split|bulk|chahiye|lena|lene|karne|banao|banwao)\b|ऑर्डर|खरीद|थोक|चाहिए|बुक/i.test(
      normalizedText,
    );

  const expandedSet = new Set<string>();
  let suggestedCategory: (typeof SAHAYAK_CATEGORIES)[number] | undefined;
  let suggestedQuery: string | undefined;

  for (const rule of HINGLISH_SYNONYM_RULES) {
    if (rule.pattern.test(normalizedText)) {
      for (const term of rule.terms) expandedSet.add(term);
      if (!suggestedCategory) suggestedCategory = rule.category;
      if (!suggestedQuery && rule.query) suggestedQuery = rule.query;
    }
  }

  return {
    normalizedText,
    isHindiOrHinglish,
    hasOrderIntent,
    expandedTerms: Array.from(expandedSet),
    suggestedCategory,
    suggestedQuery,
  };
}

/**
 * Masks API keys, bearer tokens, and control whitespace before logging.
 */
export function sanitizeAgentLogText(raw: string): string {
  return raw
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, '[redacted-key]')
    .replace(/AIza[A-Za-z0-9_-]{8,}/g, '[redacted-key]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/key=[A-Za-z0-9_-]{8,}/gi, 'key=[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
}

/**
 * Grounds all compareIds, draftItems, and suggestedRoutes strictly against the
 * authoritative UP catalog so no LLM can ever hallucinate prices, ATP, lead times,
 * non-UP items, or external redirect URLs.
 */
export function groundAndValidateSahayakOutput(
  candidate: {
    reply: string;
    intent: SahayakIntent;
    filters?: Partial<SahayakFilters>;
    compareIds?: string[];
    draftItems?: Array<{ productId: string; quantity: number }>;
    suggestedRoutes?: SahayakSuggestedRoute[];
  },
  catalogById: Map<string, AuthoritativeCatalogItem>,
): SahayakAgentOutput {
  const validCompareIds: string[] = [];
  const seenCompare = new Set<string>();
  for (const id of candidate.compareIds ?? []) {
    if (validCompareIds.length >= 3) break;
    if (catalogById.has(id) && !seenCompare.has(id)) {
      seenCompare.add(id);
      validCompareIds.push(id);
    }
  }

  const groundedDraftItems: SahayakDraftItem[] = [];
  const seenDraft = new Set<string>();
  for (const rawItem of candidate.draftItems ?? []) {
    if (groundedDraftItems.length >= 20) break;
    const real = catalogById.get(rawItem.productId);
    if (!real || seenDraft.has(real.id)) continue;
    const atp = Math.max(0, Math.round(real.availableToPromise ?? real.available ?? 0));
    const available = Math.max(0, Math.round(real.available ?? atp));
    const maxAllowed = Math.max(atp, available);
    if (maxAllowed <= 0) continue;
    const safeQty = Math.max(1, Math.min(maxAllowed, Math.round(rawItem.quantity || 1)));
    const unitPriceInr = Math.max(0, Math.round(real.priceInr));
    seenDraft.add(real.id);
    groundedDraftItems.push({
      productId: real.id,
      producerId: real.producerId,
      name: real.name,
      nameHi: real.nameHi,
      district: real.district,
      category: real.category,
      quantity: safeQty,
      unitPriceInr,
      subtotalInr: unitPriceInr * safeQty,
      leadDays: Math.max(0, Math.round(real.leadDays)),
      available,
      atp,
      imageUrl: real.imageUrl,
      isSampleData: real.isSampleData ?? true,
    });
  }

  const safeRoutes: SahayakSuggestedRoute[] = [];
  const seenRoutes = new Set<string>();
  for (const route of candidate.suggestedRoutes ?? []) {
    if (safeRoutes.length >= 8) break;
    if (!isAllowedInternalRoute(route.url) || seenRoutes.has(route.url)) continue;
    seenRoutes.add(route.url);
    safeRoutes.push({
      url: route.url.slice(0, 500),
      labelEn: route.labelEn.trim().slice(0, 100) || 'Open page',
      labelHi: route.labelHi.trim().slice(0, 100) || 'पेज खोलें',
    });
  }

  const safeFilters = sahayakFiltersSchema.safeParse(candidate.filters ?? {});

  return sahayakAgentOutputSchema.parse({
    reply: candidate.reply.trim().slice(0, 2000),
    intent: candidate.intent,
    filters: safeFilters.success ? safeFilters.data : {},
    compareIds: validCompareIds,
    draftItems: groundedDraftItems,
    suggestedRoutes: safeRoutes,
  });
}

export interface ProviderAttemptResult<T> {
  ok: true;
  provider: 'gemini' | 'deepseek';
  data: T;
  trace: Array<{
    provider: 'gemini' | 'deepseek';
    ok: boolean;
    status?: number;
    code?: string;
    latencyMs: number;
  }>;
}

export interface ProviderRouterFailure {
  ok: false;
  failures: Array<{
    provider: 'gemini' | 'deepseek';
    status?: number;
    code: 'RATE_LIMITED' | 'UNCONFIGURED' | 'TIMEOUT' | 'PROVIDER_ERROR';
    message: string;
    latencyMs: number;
  }>;
  trace: Array<{
    provider: 'gemini' | 'deepseek';
    ok: boolean;
    status?: number;
    code?: string;
    latencyMs: number;
  }>;
}

/**
 * Pure multi-provider execution router supporting Gemini primary + DeepSeek
 * automatic fallback (or Gemini-only vision with optional text failover).
 */
export async function runWithProviderFailover<T>(
  providers: Array<{
    name: 'gemini' | 'deepseek';
    enabled: boolean;
    run: () => Promise<T>;
  }>,
  classifyError: (
    provider: 'gemini' | 'deepseek',
    err: unknown,
  ) => {
    status?: number;
    code: 'RATE_LIMITED' | 'UNCONFIGURED' | 'TIMEOUT' | 'PROVIDER_ERROR';
    message: string;
  },
  onAttempt?: (entry: {
    provider: 'gemini' | 'deepseek';
    ok: boolean;
    status?: number;
    code?: string;
    latencyMs: number;
    error?: string;
  }) => void,
): Promise<ProviderAttemptResult<T> | ProviderRouterFailure> {
  const trace: ProviderAttemptResult<T>['trace'] = [];
  const failures: ProviderRouterFailure['failures'] = [];

  for (const candidate of providers) {
    if (!candidate.enabled) continue;
    const start = Date.now();
    try {
      const data = await candidate.run();
      const latencyMs = Math.max(0, Date.now() - start);
      const entry = { provider: candidate.name, ok: true, latencyMs };
      trace.push(entry);
      onAttempt?.(entry);
      return { ok: true, provider: candidate.name, data, trace };
    } catch (err) {
      const latencyMs = Math.max(0, Date.now() - start);
      const info = classifyError(candidate.name, err);
      const entry = {
        provider: candidate.name,
        ok: false,
        status: info.status,
        code: info.code,
        latencyMs,
      };
      trace.push(entry);
      failures.push({
        provider: candidate.name,
        status: info.status,
        code: info.code,
        message: sanitizeAgentLogText(info.message),
        latencyMs,
      });
      onAttempt?.({ ...entry, error: sanitizeAgentLogText(info.message) });
    }
  }

  return { ok: false, failures, trace };
}
