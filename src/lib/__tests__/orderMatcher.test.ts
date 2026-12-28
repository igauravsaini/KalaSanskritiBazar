import { describe, expect, it } from 'vitest';
import { getPreviewCatalog } from '../../data/seedData';
import { getUpGiRegistryData } from '../../data/upGiDirectory';
import { computeDaysLeft, getFutureIsoDate, matchBulkOrder } from '../orderMatcher';

const coreCatalog = getPreviewCatalog();
const upRegistry = getUpGiRegistryData();
const allProducers = [...coreCatalog.producers, ...upRegistry.producers];
const allProducts = [...coreCatalog.products, ...upRegistry.products];

describe('orderMatcher', () => {
  it('computes deterministic future ISO dates and positive daysLeft', () => {
    const target = getFutureIsoDate(20);
    expect(target).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(computeDaysLeft(target)).toBe(20);
    expect(computeDaysLeft('invalid-date')).toBe(21);
    expect(computeDaysLeft('2000-01-01')).toBe(1);
  });

  it('splits 1000 brass diyas deterministically across 4 workshops with zero shortfall', () => {
    const neededBy = getFutureIsoDate(20);
    const input = {
      rawText: 'Order 1000 brass diyas for Lucknow within 20 days',
      category: 'brass' as const,
      quantity: 1000,
      productQuery: 'diya',
      neededBy,
      deliveryCity: 'Lucknow',
      budgetInr: 100_000,
    };

    const plan1 = matchBulkOrder(input, allProducers, allProducts);
    const plan2 = matchBulkOrder(input, allProducers, allProducts);

    expect(plan1).toEqual(plan2);
    expect(plan1.allocations).toHaveLength(4);
    expect(plan1.allocatedQuantity).toBe(1000);
    expect(plan1.shortfall).toBe(0);
    expect(plan1.totalInr).toBe(126_950);
    expect(plan1.overBudget).toBe(true);
    expect(plan1.canPersistToFirestore).toBe(true);
  });

  it('handles retail orders (1-10 pcs) in a single workshop allocation', () => {
    const plan = matchBulkOrder(
      {
        rawText: '3 brass diyas',
        category: 'brass',
        quantity: 3,
        productQuery: 'diya',
        neededBy: getFutureIsoDate(14),
        deliveryCity: 'Delhi',
      },
      allProducers,
      allProducts,
    );

    expect(plan.allocations).toHaveLength(1);
    expect(plan.allocatedQuantity).toBe(3);
    expect(plan.shortfall).toBe(0);
    expect(plan.canPersistToFirestore).toBe(true);
  });

  it('reports accurate shortfall when demand exceeds total catalog capacity', () => {
    const plan = matchBulkOrder(
      {
        rawText: '90000 brass diyas',
        category: 'brass',
        quantity: 90_000,
        productQuery: 'diya',
        neededBy: getFutureIsoDate(30),
        deliveryCity: 'Mumbai',
      },
      allProducers,
      allProducts,
    );

    expect(plan.shortfall).toBeGreaterThan(0);
    expect(plan.allocatedQuantity + plan.shortfall).toBe(90_000);
    expect(plan.canPersistToFirestore).toBe(false);
  });

  it('filters out workshops whose leadDays exceed daysLeft', () => {
    const tightPlan = matchBulkOrder(
      {
        rawText: '100 brass diyas tomorrow',
        category: 'brass',
        quantity: 100,
        productQuery: 'diya',
        neededBy: getFutureIsoDate(1),
        deliveryCity: 'Lucknow',
      },
      allProducers,
      allProducts,
    );

    expect(tightPlan.daysLeft).toBe(1);
    for (const line of tightPlan.allocations) {
      expect(line.leadDays).toBeLessThanOrEqual(1);
    }
  });

  it('flags fallback when preferred district alone cannot fulfill full quantity', () => {
    const plan = matchBulkOrder(
      {
        rawText: '10000 silk sarees from Varanasi',
        category: 'textile',
        quantity: 10_000,
        preferredDistrict: 'Varanasi',
        neededBy: getFutureIsoDate(45),
        deliveryCity: 'Delhi',
      },
      allProducers,
      allProducts,
    );

    expect(plan.usedFallbackToCategory).toBe(true);
    expect(plan.allocations.length).toBeGreaterThan(0);
  });

  it('respects strictBudget, MOQ, maximumOrderQuantity, and preferLiveOnly', () => {
    const liveProducer = {
      id: 'biz-live-1',
      name: 'Awadh Brass Distributors',
      nameHi: 'अवध पीतल वितरक',
      district: 'Moradabad',
      craft: 'brass' as const,
      verification: 'Not Yet Verified' as const,
      rating: 4.8,
      isSampleData: false,
      createdBy: 'uid-owner-1',
      supplierRole: 'distributor' as const,
    };
    const liveProducts = [
      {
        id: 'prod-live-cheap',
        producerId: 'biz-live-1',
        businessId: 'biz-live-1',
        ownerUid: 'uid-owner-1',
        name: 'Live Brass Diya Pack',
        nameHi: 'लाइव पीतल दीया',
        category: 'brass' as const,
        district: 'Moradabad',
        priceInr: 100,
        minimumOrderQuantity: 20,
        maximumOrderQuantity: 40,
        readyStock: 80,
        monthlyProductionCapacity: 20,
        committedQuantity: 0,
        reservedQuantity: 0,
        availableToPromise: 100,
        leadDays: 5,
        available: 100,
        capacityUpdatedAt: '2020-01-01T00:00:00.000Z',
        imageUrl: '',
        story: 'Handcrafted brass lamp from Moradabad cluster.',
        storyHi: 'मुरादाबाद क्लस्टर का हस्तनिर्मित पीतल दीया।',
        listingStatus: 'active' as const,
        isSampleData: false,
        createdBy: 'uid-owner-1',
        supplierRole: 'distributor' as const,
      },
      {
        id: 'prod-live-expensive',
        producerId: 'biz-live-1',
        businessId: 'biz-live-1',
        ownerUid: 'uid-owner-1',
        name: 'Premium Brass Lamp',
        nameHi: 'प्रीमियम पीतल लैंप',
        category: 'brass' as const,
        district: 'Moradabad',
        priceInr: 900,
        minimumOrderQuantity: 5,
        leadDays: 5,
        available: 100,
        availableToPromise: 100,
        capacityUpdatedAt: new Date().toISOString(),
        imageUrl: '',
        story: 'Premium artisan brass lamp.',
        storyHi: 'प्रीमियम कारीगर पीतल लैंप।',
        listingStatus: 'active' as const,
        isSampleData: false,
        createdBy: 'uid-owner-1',
      },
    ];

    // Strict budget filters out expensive item, maxOrderQuantity caps single line at 40
    const strictPlan = matchBulkOrder(
      {
        rawText: '50 brass lamps under 10000',
        category: 'brass',
        quantity: 50,
        budgetInr: 10_000,
        strictBudget: true,
        preferredDistrict: 'Moradabad',
        preferLiveOnly: true,
        neededBy: getFutureIsoDate(15),
        deliveryCity: 'Lucknow',
      },
      [liveProducer],
      liveProducts,
    );
    expect(strictPlan.allocations).toHaveLength(1);
    const firstLine = strictPlan.allocations[0] as {
      quantity: number;
      supplierRole?: string;
      staleCapacity?: boolean;
      isLiveListing?: boolean;
      matchReasons?: string[];
    };
    expect(firstLine.quantity).toBe(40);
    expect(strictPlan.shortfall).toBe(10);
    expect(firstLine.supplierRole).toBe('distributor');
    expect(firstLine.staleCapacity).toBe(true);
    expect(firstLine.isLiveListing).toBe(true);
    expect(firstLine.matchReasons?.some((r) => r.includes('Distributor'))).toBe(true);

    // Below MOQ filters out the cheap listing
    const smallOrder = matchBulkOrder(
      {
        rawText: '5 brass lamps',
        category: 'brass',
        quantity: 5,
        preferLiveOnly: true,
        neededBy: getFutureIsoDate(15),
        deliveryCity: 'Lucknow',
      },
      [liveProducer],
      liveProducts,
    );
    expect(smallOrder.allocations[0]?.productId).toBe('prod-live-expensive');
  });
});

