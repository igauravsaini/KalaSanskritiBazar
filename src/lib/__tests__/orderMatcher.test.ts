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
});
