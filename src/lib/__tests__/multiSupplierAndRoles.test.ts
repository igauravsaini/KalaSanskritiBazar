import { describe, expect, it } from 'vitest';
import {
  canManageBusinessResource,
  hasBuyerCapability,
  hasProducerCapability,
} from '../businessPostService';
import { groupCartBySupplier, summarizeMultiSupplierDraft } from '../multiSupplierCart';
import type { MultiSupplierCartItem } from '../../types/marketplace';

function makeItem(overrides: Partial<MultiSupplierCartItem> = {}): MultiSupplierCartItem {
  return {
    productId: 'prod-1',
    businessId: 'biz-a',
    supplierOwnerUid: 'uid-a',
    businessName: 'Moradabad Brass Works',
    name: 'Hand-Etched Brass Urli',
    nameHi: 'पीतल उरली',
    category: 'brass',
    district: 'Moradabad',
    unitPriceInr: 500,
    leadDays: 10,
    moq: 5,
    available: 100,
    quantity: 10,
    isLiveListing: true,
    ...overrides,
  };
}

describe('multiSupplierCart', () => {
  it('supports splitting the same craft across multiple producer business profiles', () => {
    const items: MultiSupplierCartItem[] = [
      makeItem({
        productId: 'brass-1',
        businessId: 'biz-moradabad-1',
        businessName: 'Kala Brass Workshop',
        district: 'Moradabad',
        quantity: 20,
        unitPriceInr: 400,
        leadDays: 8,
      }),
      makeItem({
        productId: 'brass-2',
        businessId: 'biz-moradabad-2',
        businessName: 'Thathera Heritage Studio',
        district: 'Moradabad',
        quantity: 30,
        unitPriceInr: 450,
        leadDays: 14,
      }),
    ];

    const summary = summarizeMultiSupplierDraft(items);
    expect(summary.supplierCount).toBe(2);
    expect(summary.splitSameCraftSuppliers).toBe(true);
    expect(summary.multiCraftOrder).toBe(false);
    expect(summary.totalQuantity).toBe(50);
    expect(summary.totalInr).toBe(20 * 400 + 30 * 450);
    expect(summary.maxLeadDays).toBe(14);
    expect(summary.groups).toHaveLength(2);
  });

  it('supports combining different crafts from different business profiles with per-supplier subtotals', () => {
    const items: MultiSupplierCartItem[] = [
      makeItem({
        productId: 'brass-1',
        businessId: 'biz-moradabad',
        businessName: 'Moradabad Brass Works',
        category: 'brass',
        district: 'Moradabad',
        quantity: 10,
        unitPriceInr: 600,
        leadDays: 12,
        isLiveListing: true,
      }),
      makeItem({
        productId: 'silk-1',
        businessId: 'biz-varanasi',
        businessName: 'Banaras Loom Collective',
        category: 'textile',
        district: 'Varanasi',
        quantity: 5,
        unitPriceInr: 2200,
        leadDays: 20,
        isLiveListing: false,
      }),
      makeItem({
        productId: 'brass-2',
        businessId: 'biz-moradabad',
        businessName: 'Moradabad Brass Works',
        category: 'brass',
        district: 'Moradabad',
        quantity: 4,
        unitPriceInr: 350,
        leadDays: 6,
        isLiveListing: true,
      }),
    ];

    const groups = groupCartBySupplier(items);
    expect(groups).toHaveLength(2);
    const moradabad = groups.find((g) => g.businessId === 'biz-moradabad');
    const varanasi = groups.find((g) => g.businessId === 'biz-varanasi');
    expect(moradabad?.subtotalInr).toBe(10 * 600 + 4 * 350);
    expect(moradabad?.totalQuantity).toBe(14);
    expect(moradabad?.maxLeadDays).toBe(12);
    expect(varanasi?.subtotalInr).toBe(5 * 2200);

    const summary = summarizeMultiSupplierDraft(items);
    expect(summary.multiCraftOrder).toBe(true);
    expect(summary.splitSameCraftSuppliers).toBe(false);
    expect(summary.hasLiveSuppliers).toBe(true);
    expect(summary.hasSampleItems).toBe(true);
    expect(summary.maxLeadDays).toBe(20);
    expect(summary.totalInr).toBe(10 * 600 + 4 * 350 + 5 * 2200);
  });
});

describe('role capabilities and owner-only business post guards', () => {
  it('distinguishes buyer vs producer capabilities with legacy role fallback', () => {
    expect(hasBuyerCapability(['consumer'], 'buyer')).toBe(true);
    expect(hasProducerCapability(['consumer'], 'buyer')).toBe(false);

    expect(hasProducerCapability(['manufacturer'], 'artisan')).toBe(true);
    expect(hasBuyerCapability(['manufacturer'], 'artisan')).toBe(false);

    expect(hasBuyerCapability(['consumer', 'artisan'], 'artisan')).toBe(true);
    expect(hasProducerCapability(['consumer', 'artisan'], 'artisan')).toBe(true);

    expect(hasProducerCapability(undefined, 'artisan')).toBe(true);
    expect(hasBuyerCapability(undefined, 'buyer')).toBe(true);
  });

  it('allows only the business owner or admin to manage business posts/listings', () => {
    expect(canManageBusinessResource('uid-owner', 'uid-owner', false)).toBe(true);
    expect(canManageBusinessResource('uid-other', 'uid-owner', false)).toBe(false);
    expect(canManageBusinessResource(null, 'uid-owner', false)).toBe(false);
    expect(canManageBusinessResource('uid-admin', 'uid-owner', true)).toBe(true);
  });
});
