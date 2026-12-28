import type { CraftCategory } from './catalog';
import type {
  SahayakDraftItem,
  SahayakFilters,
  SahayakIntent,
  SahayakSuggestedRoute,
} from '../lib/sahayakSchema';

export type { SahayakDraftItem, SahayakFilters, SahayakIntent, SahayakSuggestedRoute };

export interface AssistantProductCard {
  id: string;
  name: string;
  nameHi: string;
  district: string;
  category: CraftCategory;
  priceInr: number;
  leadDays: number;
  available: number;
  atp?: number;
  imageUrl: string;
  isGiLogo?: boolean;
  giNote?: string;
  giNoteHi?: string;
  producerName: string;
  producerNameHi: string;
  rating: number;
  isRegistryItem?: boolean;
}

export interface AllocationLine {
  productId: string;
  producerId: string;
  productName: string;
  productNameHi: string;
  producerName: string;
  producerNameHi: string;
  district: string;
  quantity: number;
  unitPriceInr: number;
  subtotalInr: number;
  leadDays: number;
  available: number;
  isRegistryItem?: boolean;
}

export interface OrderProposalPlan {
  rawText: string;
  category: CraftCategory;
  productQuery?: string;
  preferredDistrict?: string;
  quantity: number;
  allocatedQuantity: number;
  shortfall: number;
  budgetInr?: number;
  overBudget: boolean;
  totalInr: number;
  neededBy: string;
  daysLeft: number;
  deliveryCity: string;
  allocations: AllocationLine[];
  canPersistToFirestore: boolean;
  usedFallbackToCategory?: boolean;
}

export interface AssistantStepBadge {
  tool: string;
  labelEn: string;
  labelHi: string;
}

export interface WebSourceCitation {
  url: string;
  title?: string;
}

export interface ImageSearchResponse {
  identifiedItem: string;
  summary: string;
  keywords: string[];
  detectedCategory?: CraftCategory;
  detectedDistrict?: string;
  matches: AssistantProductCard[];
  filterUrl: string;
  sources: WebSourceCitation[];
  groundingUnavailable?: boolean;
  error?: string;
}

export type AssistantClientAction =
  | {
      type: 'navigate';
      url: string;
      labelEn: string;
      labelHi: string;
    }
  | {
      type: 'set_language';
      lang: 'en' | 'hi';
    }
  | {
      type: 'show_products';
      products: AssistantProductCard[];
      filterUrl: string;
      totalMatched: number;
      sources?: WebSourceCitation[];
    }
  | {
      type: 'show_order_plan';
      plan: OrderProposalPlan;
    }
  | {
      type: 'show_links';
      links: Array<{
        url: string;
        labelEn: string;
        labelHi: string;
      }>;
    }
  | {
      type: 'suggest_compare';
      productIds: string[];
    }
  | {
      type: 'suggest_draft';
      items: SahayakDraftItem[];
    };

export type AssistantErrorCode =
  | 'RATE_LIMITED'
  | 'UNCONFIGURED'
  | 'TIMEOUT'
  | 'PROVIDER_ERROR';

export interface AssistantProviderTraceEntry {
  provider: 'gemini' | 'deepseek';
  ok: boolean;
  status?: number;
  code?: string;
  latencyMs: number;
}

export interface AssistantChatResponse {
  reply: string;
  intent: SahayakIntent;
  filters: SahayakFilters;
  compareIds: string[];
  draftItems: SahayakDraftItem[];
  suggestedRoutes: SahayakSuggestedRoute[];
  steps?: AssistantStepBadge[];
  actions?: AssistantClientAction[];
  provider?: 'deepseek' | 'gemini' | 'local';
  providerTrace?: AssistantProviderTraceEntry[];
  identifiedItem?: string;
  error?: string;
  errorHi?: string;
  code?: AssistantErrorCode;
  retryable?: boolean;
}
