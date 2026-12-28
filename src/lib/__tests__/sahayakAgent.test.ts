import { describe, expect, it, vi } from 'vitest';
import {
  groundAndValidateSahayakOutput,
  isAllowedInternalRoute,
  normalizeHinglishQuery,
  runWithProviderFailover,
  sanitizeAgentLogText,
  type AuthoritativeCatalogItem,
} from '../sahayakSchema';

const SAMPLE_CATALOG = new Map<string, AuthoritativeCatalogItem>([
  [
    'prod_brass_1',
    {
      id: 'prod_brass_1',
      producerId: 'studio_moradabad_1',
      name: 'Moradabad Brass Diya',
      nameHi: 'मुरादाबाद पीतल दीया',
      district: 'Moradabad',
      category: 'brass',
      priceInr: 250,
      leadDays: 10,
      available: 40,
      availableToPromise: 35,
      isSampleData: true,
    },
  ],
  [
    'prod_silk_1',
    {
      id: 'prod_silk_1',
      producerId: 'studio_varanasi_1',
      name: 'Banarasi Silk Stole',
      nameHi: 'बनारसी सिल्क स्टोल',
      district: 'Varanasi',
      category: 'textile',
      priceInr: 1800,
      leadDays: 14,
      available: 20,
      availableToPromise: 20,
      isSampleData: true,
    },
  ],
  [
    'prod_pot_1',
    {
      id: 'prod_pot_1',
      producerId: 'studio_khurja_1',
      name: 'Khurja Ceramic Mug',
      nameHi: 'खुर्जा सेरामिक मग',
      district: 'Bulandshahr',
      category: 'pottery',
      priceInr: 190,
      leadDays: 8,
      available: 60,
      availableToPromise: 60,
      isSampleData: true,
    },
  ],
  [
    'prod_wood_1',
    {
      id: 'prod_wood_1',
      producerId: 'studio_saharanpur_1',
      name: 'Saharanpur Carved Tray',
      nameHi: 'सहारनपुर नक्काशीदार ट्रे',
      district: 'Saharanpur',
      category: 'wood',
      priceInr: 720,
      leadDays: 12,
      available: 15,
      availableToPromise: 15,
      isSampleData: true,
    },
  ],
]);

describe('groundAndValidateSahayakOutput', () => {
  it('clamps compareIds to valid UP catalog entries (max 3, deduplicated)', () => {
    const out = groundAndValidateSahayakOutput(
      {
        reply: 'Selected top UP crafts for comparison.',
        intent: 'compare',
        compareIds: [
          'prod_brass_1',
          'non_up_jaipur_fake',
          'prod_brass_1',
          'prod_silk_1',
          'prod_pot_1',
          'prod_wood_1',
        ],
      },
      SAMPLE_CATALOG,
    );

    expect(out.compareIds).toEqual(['prod_brass_1', 'prod_silk_1', 'prod_pot_1']);
  });

  it('overwrites draftItems with authoritative server prices, ATP, leadDays, and caps quantity', () => {
    const out = groundAndValidateSahayakOutput(
      {
        reply: 'Draft ready.',
        intent: 'multi_supplier_draft',
        draftItems: [
          { productId: 'prod_brass_1', quantity: 999 }, // exceeds available 40
          { productId: 'fake_product', quantity: 5 },
          { productId: 'prod_silk_1', quantity: 10 },
        ],
      },
      SAMPLE_CATALOG,
    );

    expect(out.draftItems).toHaveLength(2);
    expect(out.draftItems[0]).toMatchObject({
      productId: 'prod_brass_1',
      unitPriceInr: 250,
      quantity: 40,
      subtotalInr: 10000,
      atp: 35,
      leadDays: 10,
      district: 'Moradabad',
    });
    expect(out.draftItems[1]).toMatchObject({
      productId: 'prod_silk_1',
      unitPriceInr: 1800,
      quantity: 10,
      subtotalInr: 18000,
      atp: 20,
      leadDays: 14,
      district: 'Varanasi',
    });
  });

  it('filters suggestedRoutes strictly to allowlisted internal routes', () => {
    const out = groundAndValidateSahayakOutput(
      {
        reply: 'Here are safe links.',
        intent: 'navigate',
        suggestedRoutes: [
          { url: '/order?category=brass&quantity=50', labelEn: 'Order', labelHi: 'ऑर्डर' },
          { url: '/buyer/dashboard?tab=draft', labelEn: 'Draft', labelHi: 'ड्राफ्ट' },
          { url: 'https://evil.example/phish', labelEn: 'Bad', labelHi: 'गलत' },
          { url: '//evil.example', labelEn: 'Bad2', labelHi: 'गलत' },
          { url: '/order?category=brass&quantity=50', labelEn: 'Dup', labelHi: 'डुप्लीकेट' },
        ],
      },
      SAMPLE_CATALOG,
    );

    expect(out.suggestedRoutes).toHaveLength(2);
    expect(out.suggestedRoutes.map((r) => r.url)).toEqual([
      '/order?category=brass&quantity=50',
      '/buyer/dashboard?tab=draft',
    ]);
  });
});

describe('isAllowedInternalRoute', () => {
  it('accepts safe app routes and blocks external or protocol-relative URLs', () => {
    expect(isAllowedInternalRoute('/')).toBe(true);
    expect(isAllowedInternalRoute('/products?district=Varanasi')).toBe(true);
    expect(isAllowedInternalRoute('/products/prod_brass_1')).toBe(true);
    expect(isAllowedInternalRoute('/buyer/dashboard?tab=draft')).toBe(true);
    expect(isAllowedInternalRoute('/producer')).toBe(true);
    expect(isAllowedInternalRoute('https://google.com')).toBe(false);
    expect(isAllowedInternalRoute('//google.com')).toBe(false);
    expect(isAllowedInternalRoute('javascript:alert(1)')).toBe(false);
  });
});

describe('sanitizeAgentLogText', () => {
  it('redacts DeepSeek, Gemini, Bearer tokens, and query-param keys', () => {
    const raw =
      'Error Bearer sk-1234567890abcdef and AIzaSyD1234567890abcdefg?key=AIzaSyAnotherSecret12345';
    const clean = sanitizeAgentLogText(raw);
    expect(clean).not.toContain('sk-1234567890abcdef');
    expect(clean).not.toContain('AIzaSyD1234567890abcdefg');
    expect(clean).not.toContain('AIzaSyAnotherSecret12345');
    expect(clean).toContain('[redacted');
  });
});

describe('runWithProviderFailover', () => {
  it('returns Gemini result directly without invoking DeepSeek when Gemini succeeds', async () => {
    const dsSpy = vi.fn(async () => 'from-deepseek');
    const result = await runWithProviderFailover(
      [
        { name: 'gemini', enabled: true, run: async () => 'from-gemini' },
        { name: 'deepseek', enabled: true, run: dsSpy },
      ],
      () => ({ status: 500, code: 'PROVIDER_ERROR', message: 'fail' }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.provider).toBe('gemini');
      expect(result.data).toBe('from-gemini');
      expect(result.trace).toHaveLength(1);
    }
    expect(dsSpy).not.toHaveBeenCalled();
  });

  it('automatically fails over to DeepSeek when Gemini throws 429 or timeout', async () => {
    const attempts: string[] = [];
    const result = await runWithProviderFailover(
      [
        {
          name: 'gemini',
          enabled: true,
          run: async () => {
            throw new Error('429 RESOURCE_EXHAUSTED');
          },
        },
        { name: 'deepseek', enabled: true, run: async () => 'recovered-via-deepseek' },
      ],
      (_p, err) => ({
        status: 429,
        code: 'RATE_LIMITED',
        message: err instanceof Error ? err.message : 'err',
      }),
      (entry) => attempts.push(`${entry.provider}:${entry.ok}`),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.provider).toBe('deepseek');
      expect(result.data).toBe('recovered-via-deepseek');
      expect(result.trace).toHaveLength(2);
    }
    expect(attempts).toEqual(['gemini:false', 'deepseek:true']);
  });

  it('returns structured failures when BOTH providers fail or are unconfigured', async () => {
    const result = await runWithProviderFailover(
      [
        {
          name: 'gemini',
          enabled: true,
          run: async () => {
            throw new Error('TIMEOUT');
          },
        },
        {
          name: 'deepseek',
          enabled: true,
          run: async () => {
            throw new Error('503 unavailable');
          },
        },
      ],
      (_p, err) => ({
        status: 504,
        code: 'TIMEOUT',
        message: err instanceof Error ? err.message : 'err',
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.failures).toHaveLength(2);
      expect(result.failures.map((f) => f.provider)).toEqual(['gemini', 'deepseek']);
    }
  });
});

describe('normalizeHinglishQuery', () => {
  it('maps "MUJHE LAMP ORDER KRNE HAI" to brass diya with order and Hindi/Hinglish intent', () => {
    const out = normalizeHinglishQuery('MUJHE LAMP ORDER KRNE HAI');
    expect(out.isHindiOrHinglish).toBe(true);
    expect(out.hasOrderIntent).toBe(true);
    expect(out.suggestedCategory).toBe('brass');
    expect(out.suggestedQuery).toBe('diya');
  });

  it('normalizes Romanized Hindi craft requests accurately', () => {
    const saree = normalizeHinglishQuery('banarsi saree dikhao');
    expect(saree.isHindiOrHinglish).toBe(true);
    expect(saree.suggestedCategory).toBe('textile');

    const diya = normalizeHinglishQuery('pital diya bulk chahiye');
    expect(diya.isHindiOrHinglish).toBe(true);
    expect(diya.hasOrderIntent).toBe(true);
    expect(diya.suggestedCategory).toBe('brass');
    expect(diya.suggestedQuery).toBe('diya');
  });

  it('does not trigger false craft or order intent on plain greetings', () => {
    const out = normalizeHinglishQuery('hello');
    expect(out.isHindiOrHinglish).toBe(false);
    expect(out.hasOrderIntent).toBe(false);
    expect(out.suggestedCategory).toBeUndefined();
  });
});
