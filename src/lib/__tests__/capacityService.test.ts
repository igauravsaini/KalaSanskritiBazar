import { describe, expect, it } from 'vitest';
import {
  CAPACITY_STALE_DAYS,
  canReserveCapacity,
  computeAvailableToPromise,
  isCapacityStale,
} from '../capacityService';

describe('capacityService', () => {
  it('computes Available-to-Promise (ATP) and clamps negative values to zero', () => {
    expect(
      computeAvailableToPromise({
        readyStock: 100,
        monthlyProductionCapacity: 250,
        committedQuantity: 40,
        reservedQuantity: 10,
      }),
    ).toBe(300);

    expect(
      computeAvailableToPromise({
        readyStock: 10,
        monthlyProductionCapacity: 5,
        committedQuantity: 50,
        reservedQuantity: 10,
      }),
    ).toBe(0);

    expect(computeAvailableToPromise({})).toBe(0);
  });

  it('detects stale capacity updates accurately', () => {
    const now = Date.parse('2026-12-28T12:00:00.000Z');
    const fresh = new Date(now - 3 * 86_400_000).toISOString();
    const stale = new Date(now - (CAPACITY_STALE_DAYS + 1) * 86_400_000).toISOString();

    expect(isCapacityStale(fresh, now)).toBe(false);
    expect(isCapacityStale(stale, now)).toBe(true);
    expect(isCapacityStale(undefined, now)).toBe(true);
    expect(isCapacityStale('not-a-date', now)).toBe(true);
  });

  it('validates MOQ, maxOrderQty, positive numbers, and prevents overselling', () => {
    expect(canReserveCapacity(100, 0, 1)).toEqual({
      ok: false,
      reason: 'Quantity must be positive.',
    });
    expect(canReserveCapacity(100, 5, 10)).toEqual({
      ok: false,
      reason: 'Minimum order quantity is 10.',
    });
    expect(canReserveCapacity(100, 60, 10, 50)).toEqual({
      ok: false,
      reason: 'Maximum order quantity is 50.',
    });
    expect(canReserveCapacity(25, 30, 1)).toEqual({
      ok: false,
      reason: 'Only 25 units available to promise.',
    });
    expect(canReserveCapacity(100, 40, 10, 50)).toEqual({ ok: true });
  });
});
