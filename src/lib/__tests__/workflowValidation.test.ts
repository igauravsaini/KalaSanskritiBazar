import { describe, expect, it } from 'vitest';
import {
  canTransitionAllocation,
  canTransitionOrder,
  canTransitionQuote,
  classifyPassportVerification,
  DEFAULT_ROLE_PERMISSIONS,
  deriveCapacityView,
  evaluateOrderConfirmationReadiness,
  isReservationExpired,
  MAX_DOC_SIZE_BYTES,
  validateDocumentUpload,
  validateQuoteForAward,
} from '../workflowValidation';

describe('DEFAULT_ROLE_PERMISSIONS', () => {
  it('grants full permissions to owner and zero write permissions to viewer', () => {
    expect(DEFAULT_ROLE_PERMISSIONS.owner).toContain('manage_members');
    expect(DEFAULT_ROLE_PERMISSIONS.owner).toContain('manage_documents');
    expect(DEFAULT_ROLE_PERMISSIONS.owner).toContain('view_private');
    expect(DEFAULT_ROLE_PERMISSIONS.viewer).toEqual([]);
  });

  it('scopes inventory_manager and order_manager narrowly', () => {
    expect(DEFAULT_ROLE_PERMISSIONS.inventory_manager).toEqual(['manage_capacity', 'manage_products']);
    expect(DEFAULT_ROLE_PERMISSIONS.order_manager).toEqual(['manage_orders']);
  });
});

describe('canTransitionAllocation', () => {
  it('blocks buyer from accepting, declining, or advancing supplier production states', () => {
    expect(canTransitionAllocation('pending', 'accepted', 'buyer')).toBe(false);
    expect(canTransitionAllocation('pending', 'declined', 'buyer')).toBe(false);
    expect(canTransitionAllocation('accepted', 'in_production', 'buyer')).toBe(false);
    expect(canTransitionAllocation('in_production', 'ready_for_dispatch', 'buyer')).toBe(false);
    expect(canTransitionAllocation('ready_for_dispatch', 'dispatched', 'buyer')).toBe(false);
  });

  it('allows supplier and admin to accept, decline, and fulfil allocations', () => {
    expect(canTransitionAllocation('pending', 'accepted', 'supplier')).toBe(true);
    expect(canTransitionAllocation('pending', 'declined', 'supplier')).toBe(true);
    expect(canTransitionAllocation('accepted', 'in_production', 'supplier')).toBe(true);
    expect(canTransitionAllocation('in_production', 'ready_for_dispatch', 'supplier')).toBe(true);
    expect(canTransitionAllocation('ready_for_dispatch', 'dispatched', 'supplier')).toBe(true);
    expect(canTransitionAllocation('dispatched', 'delivered', 'supplier')).toBe(true);
    expect(canTransitionAllocation('pending', 'accepted', 'admin')).toBe(true);
  });

  it('allows buyer to cancel/release pending or accepted allocations and confirm delivery after dispatch', () => {
    expect(canTransitionAllocation('pending', 'cancelled', 'buyer')).toBe(true);
    expect(canTransitionAllocation('pending', 'released', 'buyer')).toBe(true);
    expect(canTransitionAllocation('accepted', 'cancelled', 'buyer')).toBe(true);
    expect(canTransitionAllocation('dispatched', 'delivered', 'buyer')).toBe(true);
    expect(canTransitionAllocation('delivered', 'disputed', 'buyer')).toBe(true);
  });

  it('locks terminal allocation statuses', () => {
    expect(canTransitionAllocation('declined', 'accepted', 'admin')).toBe(false);
    expect(canTransitionAllocation('released', 'accepted', 'supplier')).toBe(false);
    expect(canTransitionAllocation('cancelled', 'accepted', 'admin')).toBe(false);
  });
});

describe('canTransitionQuote', () => {
  it('enforces supplier vs buyer actions and locks terminal quotes', () => {
    expect(canTransitionQuote('submitted', 'revised', 'supplier')).toBe(true);
    expect(canTransitionQuote('submitted', 'withdrawn', 'supplier')).toBe(true);
    expect(canTransitionQuote('submitted', 'awarded', 'supplier')).toBe(false);
    expect(canTransitionQuote('submitted', 'awarded', 'buyer')).toBe(true);
    expect(canTransitionQuote('submitted', 'clarification_requested', 'buyer')).toBe(true);
    expect(canTransitionQuote('clarification_requested', 'revised', 'supplier')).toBe(true);
    expect(canTransitionQuote('awarded', 'withdrawn', 'supplier')).toBe(false);
    expect(canTransitionQuote('withdrawn', 'awarded', 'buyer')).toBe(false);
    expect(canTransitionQuote('expired', 'awarded', 'admin')).toBe(false);
  });
});

describe('evaluateOrderConfirmationReadiness & canTransitionOrder', () => {
  it('blocks empty, pending, and all-declined allocation sets', () => {
    expect(evaluateOrderConfirmationReadiness([]).mode).toBe('blocked');
    expect(evaluateOrderConfirmationReadiness(['accepted', 'pending']).mode).toBe('blocked');
    expect(evaluateOrderConfirmationReadiness(['declined', 'released']).mode).toBe('blocked');
  });

  it('requires explicit opt-in for partial fulfilment and allows full acceptance', () => {
    expect(evaluateOrderConfirmationReadiness(['accepted', 'declined'], false).mode).toBe('blocked');
    expect(evaluateOrderConfirmationReadiness(['accepted', 'declined'], true)).toEqual({
      ready: true,
      mode: 'partial',
    });
    expect(evaluateOrderConfirmationReadiness(['accepted', 'in_production']).mode).toBe('full');
  });

  it('controls order lifecycle transitions safely', () => {
    expect(canTransitionOrder('pending_supplier_acceptance', 'confirmed', ['pending'])).toBe(false);
    expect(canTransitionOrder('pending_supplier_acceptance', 'confirmed', ['accepted'])).toBe(true);
    expect(
      canTransitionOrder('pending_supplier_acceptance', 'partially_fulfilled', ['accepted', 'declined'], true),
    ).toBe(true);
    expect(canTransitionOrder('partially_fulfilled', 'confirmed', ['accepted', 'declined'])).toBe(true);
    expect(canTransitionOrder('pending_supplier_acceptance', 'cancelled')).toBe(true);
    expect(canTransitionOrder('dispatched', 'cancelled')).toBe(false);
    expect(canTransitionOrder('dispatched', 'delivered')).toBe(true);
  });
});

describe('deriveCapacityView', () => {
  it('separates ready stock vs monthly production capacity without double-counting', () => {
    const view = deriveCapacityView({
      readyStock: 40,
      monthlyProductionCapacity: 100,
      committedQuantity: 25,
      reservedQuantity: 10,
    });
    expect(view).toEqual({
      readyStock: 40,
      monthlyProductionCapacity: 100,
      committedQuantity: 25,
      reservedQuantity: 10,
      availableReadyStock: 5,
      availableProductionCapacity: 100,
      availableToPromise: 105,
    });
  });

  it('overflows locks from ready stock into monthly production capacity and prevents negatives', () => {
    const overflow = deriveCapacityView({
      readyStock: 20,
      monthlyProductionCapacity: 50,
      committedQuantity: 35,
      reservedQuantity: 10,
    });
    expect(overflow.availableReadyStock).toBe(0);
    expect(overflow.availableProductionCapacity).toBe(25);
    expect(overflow.availableToPromise).toBe(25);

    const overcommitted = deriveCapacityView({
      readyStock: 10,
      monthlyProductionCapacity: 10,
      committedQuantity: 40,
      reservedQuantity: 5,
    });
    expect(overcommitted.availableReadyStock).toBe(0);
    expect(overcommitted.availableProductionCapacity).toBe(0);
    expect(overcommitted.availableToPromise).toBe(0);
  });
});

describe('isReservationExpired', () => {
  it('detects past, future, and invalid timestamps accurately', () => {
    const now = Date.parse('2026-12-28T10:00:00.000Z');
    expect(isReservationExpired('2026-12-28T09:59:59.000Z', now)).toBe(true);
    expect(isReservationExpired('2026-12-28T10:00:00.000Z', now)).toBe(true);
    expect(isReservationExpired('2026-12-28T12:00:00.000Z', now)).toBe(false);
    expect(isReservationExpired('not-a-date', now)).toBe(false);
    expect(isReservationExpired(undefined, now)).toBe(false);
  });
});

describe('validateQuoteForAward', () => {
  const baseRequirement = { id: 'req_1', buyerUid: 'buyer_1', quantity: 100 };
  const baseQuote = {
    id: 'q_1',
    requirementId: 'req_1',
    buyerUid: 'buyer_1',
    businessId: 'biz_1',
    submittedByUid: 'seller_1',
    status: 'submitted' as const,
    quantityOffered: 80,
    moq: 10,
    unitPriceInr: 450,
    validUntil: '2027-01-15',
  };

  it('passes valid quote award matching server price and capacity', () => {
    const result = validateQuoteForAward({
      quote: baseQuote,
      expectedUnitPriceInr: 450,
      requirement: baseRequirement,
      awardQty: 50,
      businessStatus: 'approved',
      currentAtp: 80,
      existingQuoteIds: new Set(),
      cumulativeAwardQty: 0,
      nowIso: '2026-12-28T10:00:00.000Z',
    });
    expect(result).toEqual({ ok: true });
  });

  it('rejects missing, duplicate, mismatched, expired, unapproved, and tampered awards', () => {
    const base = {
      requirement: baseRequirement,
      awardQty: 20,
      businessStatus: 'approved',
      currentAtp: 80,
      existingQuoteIds: new Set<string>(),
      cumulativeAwardQty: 0,
      nowIso: '2026-12-28T10:00:00.000Z',
    };

    expect(validateQuoteForAward({ ...base, quote: null }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: baseQuote, existingQuoteIds: new Set(['q_1']) }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: { ...baseQuote, requirementId: 'other' } }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: { ...baseQuote, buyerUid: 'other' } }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: { ...baseQuote, status: 'withdrawn' } }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: { ...baseQuote, validUntil: '2026-12-20' } }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: baseQuote, businessStatus: 'suspended' }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: baseQuote, awardQty: 0 }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: baseQuote, awardQty: 5 }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: baseQuote, awardQty: 90 }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: baseQuote, expectedUnitPriceInr: 100 }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: baseQuote, cumulativeAwardQty: 90, awardQty: 20 }).ok).toBe(false);
    expect(validateQuoteForAward({ ...base, quote: baseQuote, currentAtp: 15, awardQty: 20 }).ok).toBe(false);
  });
});

describe('classifyPassportVerification', () => {
  it('prioritizes revoked, then distinguishes verified, partially_verified, pending, and not_verified', () => {
    expect(classifyPassportVerification(['gi_registration_checked'], 'revoked')).toBe('revoked');
    expect(classifyPassportVerification(['seller_identity_verified', 'batch_records_reviewed'])).toBe('verified');
    expect(classifyPassportVerification(['seller_identity_verified', 'pending_review'])).toBe('partially_verified');
    expect(classifyPassportVerification(['pending_review'])).toBe('pending');
    expect(classifyPassportVerification(['not_verified'])).toBe('not_verified');
  });
});

describe('validateDocumentUpload', () => {
  it('accepts PDF, JPEG, and PNG within 10 MB and rejects unsafe or oversized files', () => {
    expect(validateDocumentUpload({ name: 'gi.pdf', type: 'application/pdf', size: 1024 })).toEqual({ ok: true });
    expect(validateDocumentUpload({ name: 'shop.jpg', type: 'image/jpeg', size: 2048 })).toEqual({ ok: true });
    expect(validateDocumentUpload({ name: 'cert.png', type: 'image/png', size: MAX_DOC_SIZE_BYTES })).toEqual({
      ok: true,
    });
    expect(validateDocumentUpload({ name: 'script.html', type: 'text/html', size: 512 }).ok).toBe(false);
    expect(validateDocumentUpload({ name: 'empty.pdf', type: 'application/pdf', size: 0 }).ok).toBe(false);
    expect(
      validateDocumentUpload({ name: 'huge.pdf', type: 'application/pdf', size: MAX_DOC_SIZE_BYTES + 1 }).ok,
    ).toBe(false);
  });
});
