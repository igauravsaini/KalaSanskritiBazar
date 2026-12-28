import type {
  AllocationStatus,
  BusinessMemberRole,
  BusinessPermission,
  OrderStatus,
  PassportVerificationLabel,
  QuoteStatus,
} from '../types/marketplace';

/**
 * Pure workflow & validation helpers (zero Firebase imports).
 * Safe to import from client services, Vitest unit tests, and Node 22 scripts.
 */

export const DEFAULT_ROLE_PERMISSIONS: Record<BusinessMemberRole, BusinessPermission[]> = {
  owner: [
    'manage_members',
    'manage_documents',
    'manage_products',
    'manage_capacity',
    'manage_orders',
    'manage_posts',
    'manage_gi_claims',
    'view_private',
  ],
  manager: [
    'manage_products',
    'manage_capacity',
    'manage_orders',
    'manage_posts',
    'manage_gi_claims',
    'view_private',
  ],
  inventory_manager: ['manage_capacity', 'manage_products'],
  order_manager: ['manage_orders'],
  viewer: [],
};

export type WorkflowActorRole = 'buyer' | 'supplier' | 'admin';

export const ALLOWED_ALLOCATION_TRANSITIONS: Record<
  AllocationStatus,
  Array<{ to: AllocationStatus; roles: WorkflowActorRole[] }>
> = {
  pending: [
    { to: 'accepted', roles: ['supplier', 'admin'] },
    { to: 'declined', roles: ['supplier', 'admin'] },
    { to: 'released', roles: ['buyer', 'admin'] },
    { to: 'cancelled', roles: ['buyer', 'admin'] },
  ],
  accepted: [
    { to: 'in_production', roles: ['supplier', 'admin'] },
    { to: 'ready_for_dispatch', roles: ['supplier', 'admin'] },
    { to: 'delayed', roles: ['supplier', 'admin'] },
    { to: 'released', roles: ['buyer', 'admin'] },
    { to: 'cancelled', roles: ['buyer', 'admin'] },
    { to: 'disputed', roles: ['buyer', 'supplier', 'admin'] },
  ],
  delayed: [
    { to: 'in_production', roles: ['supplier', 'admin'] },
    { to: 'ready_for_dispatch', roles: ['supplier', 'admin'] },
    { to: 'disputed', roles: ['buyer', 'supplier', 'admin'] },
    { to: 'cancelled', roles: ['buyer', 'admin'] },
  ],
  in_production: [
    { to: 'ready_for_dispatch', roles: ['supplier', 'admin'] },
    { to: 'delayed', roles: ['supplier', 'admin'] },
    { to: 'disputed', roles: ['buyer', 'supplier', 'admin'] },
  ],
  ready_for_dispatch: [
    { to: 'dispatched', roles: ['supplier', 'admin'] },
    { to: 'delayed', roles: ['supplier', 'admin'] },
    { to: 'disputed', roles: ['buyer', 'supplier', 'admin'] },
  ],
  dispatched: [
    { to: 'delivered', roles: ['supplier', 'buyer', 'admin'] },
    { to: 'disputed', roles: ['buyer', 'supplier', 'admin'] },
  ],
  delivered: [{ to: 'disputed', roles: ['buyer', 'admin'] }],
  disputed: [
    { to: 'delivered', roles: ['admin'] },
    { to: 'cancelled', roles: ['admin'] },
    { to: 'released', roles: ['admin'] },
  ],
  declined: [],
  released: [],
  cancelled: [],
};

export function canTransitionAllocation(
  current: AllocationStatus,
  next: AllocationStatus,
  actorRole: WorkflowActorRole,
): boolean {
  const rules = ALLOWED_ALLOCATION_TRANSITIONS[current] ?? [];
  return rules.some((r) => r.to === next && r.roles.includes(actorRole));
}

export const ALLOWED_QUOTE_TRANSITIONS: Record<
  QuoteStatus,
  Array<{ to: QuoteStatus; roles: WorkflowActorRole[] }>
> = {
  submitted: [
    { to: 'revised', roles: ['supplier', 'admin'] },
    { to: 'withdrawn', roles: ['supplier', 'admin'] },
    { to: 'clarification_requested', roles: ['buyer', 'admin'] },
    { to: 'awarded', roles: ['buyer', 'admin'] },
    { to: 'partially_awarded', roles: ['buyer', 'admin'] },
    { to: 'rejected', roles: ['buyer', 'admin'] },
    { to: 'expired', roles: ['buyer', 'supplier', 'admin'] },
  ],
  revised: [
    { to: 'revised', roles: ['supplier', 'admin'] },
    { to: 'withdrawn', roles: ['supplier', 'admin'] },
    { to: 'clarification_requested', roles: ['buyer', 'admin'] },
    { to: 'awarded', roles: ['buyer', 'admin'] },
    { to: 'partially_awarded', roles: ['buyer', 'admin'] },
    { to: 'rejected', roles: ['buyer', 'admin'] },
    { to: 'expired', roles: ['buyer', 'supplier', 'admin'] },
  ],
  clarification_requested: [
    { to: 'revised', roles: ['supplier', 'admin'] },
    { to: 'withdrawn', roles: ['supplier', 'admin'] },
    { to: 'rejected', roles: ['buyer', 'admin'] },
  ],
  awarded: [],
  partially_awarded: [],
  rejected: [],
  withdrawn: [],
  expired: [],
};

export function canTransitionQuote(
  current: QuoteStatus,
  next: QuoteStatus,
  actorRole: WorkflowActorRole,
): boolean {
  const rules = ALLOWED_QUOTE_TRANSITIONS[current] ?? [];
  return rules.some((r) => r.to === next && r.roles.includes(actorRole));
}

export const ACTIVE_FULFILMENT_STATUSES: ReadonlySet<AllocationStatus> = new Set([
  'accepted',
  'in_production',
  'ready_for_dispatch',
  'dispatched',
  'delivered',
]);

/**
 * Computes whether a parent order may be confirmed given its allocation statuses.
 * Strictly requires all pending supplier responses to be resolved; partial confirmation
 * requires explicit opt-in when at least one allocation is accepted and others declined/released.
 */
export function evaluateOrderConfirmationReadiness(
  statuses: AllocationStatus[],
  allowPartial = false,
): { ready: boolean; mode: 'full' | 'partial' | 'blocked'; reason?: string } {
  if (statuses.length === 0) {
    return { ready: false, mode: 'blocked', reason: 'Order has no allocations.' };
  }
  const hasPending = statuses.some((s) => s === 'pending');
  if (hasPending) {
    return {
      ready: false,
      mode: 'blocked',
      reason: 'All suppliers must respond to pending allocations before confirmation.',
    };
  }
  const acceptedCount = statuses.filter((s) => ACTIVE_FULFILMENT_STATUSES.has(s)).length;
  if (acceptedCount === 0) {
    return {
      ready: false,
      mode: 'blocked',
      reason: 'No supplier allocations have been accepted.',
    };
  }
  if (acceptedCount === statuses.length) {
    return { ready: true, mode: 'full' };
  }
  if (allowPartial) {
    return { ready: true, mode: 'partial' };
  }
  return {
    ready: false,
    mode: 'blocked',
    reason: 'Some suppliers declined or released allocations. Explicitly accept partial fulfilment or cancel.',
  };
}

export function canTransitionOrder(
  current: OrderStatus,
  next: OrderStatus,
  allocStatuses: AllocationStatus[] = [],
  allowPartial = false,
): boolean {
  if (next === 'cancelled') {
    return (
      current === 'proposed' ||
      current === 'pending_supplier_acceptance' ||
      current === 'accepted' ||
      current === 'partially_fulfilled'
    );
  }
  if (current === 'proposed' || current === 'pending_supplier_acceptance') {
    if (next === 'accepted') {
      return evaluateOrderConfirmationReadiness(allocStatuses, false).ready;
    }
    if (next === 'partially_fulfilled') {
      return evaluateOrderConfirmationReadiness(allocStatuses, true).mode === 'partial';
    }
    if (next === 'confirmed') {
      return evaluateOrderConfirmationReadiness(allocStatuses, allowPartial).ready;
    }
  }
  if (current === 'accepted' || current === 'partially_fulfilled') {
    if (next === 'confirmed' || next === 'in_production') {
      return evaluateOrderConfirmationReadiness(allocStatuses, allowPartial || current === 'partially_fulfilled').ready;
    }
  }
  if (current === 'confirmed') return next === 'in_production' || next === 'ready_for_dispatch' || next === 'dispatched';
  if (current === 'in_production') return next === 'ready_for_dispatch' || next === 'dispatched';
  if (current === 'ready_for_dispatch') return next === 'dispatched' || next === 'delivered';
  if (current === 'dispatched') return next === 'delivered';
  return false;
}

export interface CapacityBreakdown {
  readyStock: number;
  monthlyProductionCapacity: number;
  committedQuantity: number;
  reservedQuantity: number;
  availableReadyStock: number;
  availableProductionCapacity: number;
  availableToPromise: number;
}

/**
 * Separates ready stock vs monthly production capacity while preventing negative numbers
 * or double-counting committed + reserved inventory.
 */
export function deriveCapacityView(input: {
  readyStock?: number;
  monthlyProductionCapacity?: number;
  committedQuantity?: number;
  reservedQuantity?: number;
}): CapacityBreakdown {
  const readyStock = Math.max(0, Math.round(input.readyStock ?? 0));
  const monthlyProductionCapacity = Math.max(0, Math.round(input.monthlyProductionCapacity ?? 0));
  const committedQuantity = Math.max(0, Math.round(input.committedQuantity ?? 0));
  const reservedQuantity = Math.max(0, Math.round(input.reservedQuantity ?? 0));
  const totalLocked = committedQuantity + reservedQuantity;

  const availableReadyStock = Math.max(0, readyStock - totalLocked);
  const lockedOverflow = Math.max(0, totalLocked - readyStock);
  const availableProductionCapacity = Math.max(0, monthlyProductionCapacity - lockedOverflow);
  const availableToPromise = availableReadyStock + availableProductionCapacity;

  return {
    readyStock,
    monthlyProductionCapacity,
    committedQuantity,
    reservedQuantity,
    availableReadyStock,
    availableProductionCapacity,
    availableToPromise,
  };
}

export function isReservationExpired(expiresAtIso: string | Date | number | undefined, nowMs = Date.now()): boolean {
  if (!expiresAtIso) return false;
  const targetMs =
    expiresAtIso instanceof Date
      ? expiresAtIso.getTime()
      : typeof expiresAtIso === 'number'
        ? expiresAtIso
        : Date.parse(expiresAtIso);
  if (Number.isNaN(targetMs)) return false;
  return targetMs <= nowMs;
}

export interface QuoteAwardValidationInput {
  quote: {
    id: string;
    requirementId: string;
    buyerUid: string;
    businessId: string;
    submittedByUid: string;
    status: QuoteStatus;
    quantityOffered: number;
    moq: number;
    unitPriceInr: number;
    validUntil: string;
  } | null;
  expectedUnitPriceInr?: number;
  requirement: {
    id: string;
    buyerUid: string;
    quantity: number;
  };
  awardQty: number;
  businessStatus?: string;
  currentAtp?: number;
  existingQuoteIds: Set<string>;
  cumulativeAwardQty: number;
  allowOverAward?: boolean;
  nowIso?: string;
}

export function validateQuoteForAward(input: QuoteAwardValidationInput): { ok: boolean; error?: string } {
  const { quote, requirement } = input;
  if (!quote) {
    return { ok: false, error: 'Referenced quote does not exist.' };
  }
  if (input.existingQuoteIds.has(quote.id)) {
    return { ok: false, error: `Duplicate quote ${quote.id} in award request.` };
  }
  if (quote.requirementId !== requirement.id) {
    return { ok: false, error: `Quote ${quote.id} does not belong to requirement ${requirement.id}.` };
  }
  if (quote.buyerUid !== requirement.buyerUid) {
    return { ok: false, error: `Quote ${quote.id} buyer mismatch.` };
  }
  if (quote.status !== 'submitted' && quote.status !== 'revised') {
    return { ok: false, error: `Quote ${quote.id} is not awardable (status: ${quote.status}).` };
  }
  const today = (input.nowIso ?? new Date().toISOString()).slice(0, 10);
  if (quote.validUntil && /^\d{4}-\d{2}-\d{2}$/.test(quote.validUntil) && quote.validUntil < today) {
    return { ok: false, error: `Quote ${quote.id} expired on ${quote.validUntil}.` };
  }
  if (input.businessStatus && input.businessStatus !== 'approved') {
    return { ok: false, error: `Supplier business is not currently approved (${input.businessStatus}).` };
  }

  const qty = Math.round(input.awardQty);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, error: `Award quantity for quote ${quote.id} must be positive.` };
  }
  if (qty < Math.max(1, quote.moq)) {
    return { ok: false, error: `Award quantity (${qty}) is below quote MOQ (${quote.moq}).` };
  }
  if (qty > quote.quantityOffered) {
    return { ok: false, error: `Award quantity (${qty}) exceeds offered quantity (${quote.quantityOffered}).` };
  }
  if (
    input.expectedUnitPriceInr !== undefined &&
    Math.round(input.expectedUnitPriceInr) !== Math.round(quote.unitPriceInr)
  ) {
    return {
      ok: false,
      error: `Quote ${quote.id} unit price changed (expected ₹${input.expectedUnitPriceInr}, server ₹${quote.unitPriceInr}). Refresh before awarding.`,
    };
  }
  if (!input.allowOverAward && input.cumulativeAwardQty + qty > requirement.quantity) {
    return {
      ok: false,
      error: `Total awarded quantity (${input.cumulativeAwardQty + qty}) exceeds requirement quantity (${requirement.quantity}).`,
    };
  }
  if (input.currentAtp !== undefined && qty > input.currentAtp) {
    return {
      ok: false,
      error: `Insufficient live capacity for quote ${quote.id}: requested ${qty}, available ${input.currentAtp}.`,
    };
  }
  return { ok: true };
}

/**
 * Classifies a public passport's display verification summary cleanly without overstating GI checks.
 */
export function classifyPassportVerification(
  labels: PassportVerificationLabel[],
  status: 'active' | 'revoked' = 'active',
): 'revoked' | 'verified' | 'partially_verified' | 'pending' | 'not_verified' {
  if (status === 'revoked') return 'revoked';
  const verifiedSet = new Set<PassportVerificationLabel>([
    'seller_identity_verified',
    'business_profile_verified',
    'producer_details_verified',
    'gi_registration_checked',
    'authorised_user_checked',
    'batch_records_reviewed',
  ]);
  const hasVerified = labels.some((l) => verifiedSet.has(l));
  const hasPendingOrUnverified = labels.some((l) => l === 'pending_review' || l === 'not_verified');
  if (hasVerified && hasPendingOrUnverified) return 'partially_verified';
  if (hasVerified) return 'verified';
  if (labels.includes('pending_review')) return 'pending';
  return 'not_verified';
}

export const ALLOWED_DOC_CONTENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);
export const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateDocumentUpload(file: { name: string; type: string; size: number }): {
  ok: boolean;
  error?: string;
} {
  if (!ALLOWED_DOC_CONTENT_TYPES.has(file.type)) {
    return { ok: false, error: 'Only PDF, JPEG, or PNG documents are allowed.' };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  if (file.size > MAX_DOC_SIZE_BYTES) {
    return { ok: false, error: 'Document must be 10 MB or smaller.' };
  }
  return { ok: true };
}
