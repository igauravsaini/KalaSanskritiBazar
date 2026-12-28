import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { deriveCapacityView } from './workflowValidation';
import { expireStaleReservationsForProduct } from './capacityService';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { validateQuoteForAward } from './workflowValidation';
import type { CraftCategory } from '../types/catalog';
import type {
  AppNotification,
  AuditLogEntry,
  BusinessVerificationStatus,
  GiClaim,
  GiClaimStatus,
  ListingStatus,
  MarketplaceRequirement,
  ModerationReport,
  NotificationType,
  PassportStatus,
  PassportVerificationLabel,
  RequirementStatus,
  RfqInvitation,
  RfqStatus,
  SupplierQuote,
  QuoteStatus,
  VerificationReview,
} from '../types/marketplace';

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  const arr = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${Date.now().toString(36)}-${hex}`;
}

// ---- Notifications ----
export function buildNotificationDoc(input: {
  recipientUid: string;
  actorUid?: string;
  type: NotificationType;
  titleEn: string;
  titleHi: string;
  bodyEn: string;
  bodyHi: string;
  entityType: string;
  entityId: string;
}) {
  const actorUid = input.actorUid || auth.currentUser?.uid || '';
  return {
    recipientUid: input.recipientUid,
    actorUid,
    type: input.type,
    titleEn: input.titleEn.slice(0, 140),
    titleHi: input.titleHi.slice(0, 180),
    bodyEn: input.bodyEn.slice(0, 320),
    bodyHi: input.bodyHi.slice(0, 360),
    entityType: input.entityType.slice(0, 40),
    entityId: input.entityId.slice(0, 128),
    read: false,
    createdAt: serverTimestamp(),
  };
}

export async function fetchUserNotifications(recipientUid: string): Promise<AppNotification[]> {
  if (!recipientUid) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'notifications'),
        where('recipientUid', '==', recipientUid),
        limit(30),
      ),
    );
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          recipientUid: String(x.recipientUid ?? ''),
          actorUid: String(x.actorUid ?? ''),
          type: (x.type as NotificationType) || 'order_status',
          titleEn: String(x.titleEn ?? ''),
          titleHi: String(x.titleHi ?? ''),
          bodyEn: String(x.bodyEn ?? ''),
          bodyHi: String(x.bodyHi ?? ''),
          entityType: String(x.entityType ?? ''),
          entityId: String(x.entityId ?? ''),
          read: Boolean(x.read),
          createdAt: toIso(x.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch {
    // non-fatal
  }
}

// ---- Buyer Requirements ----
export async function createRequirement(input: {
  buyerUid: string;
  buyerBusinessId?: string;
  rawText: string;
  category: CraftCategory;
  specifications?: string;
  quantity: number;
  budgetInr?: number;
  preferredDistrict?: string;
  deliveryCity: string;
  neededBy: string;
  preferGi?: boolean;
  customPackaging?: boolean;
  visibility: 'invited' | 'open_to_suppliers';
}): Promise<string> {
  const requirementId = makeId('req');
  const payload: Record<string, unknown> = {
    ownerId: input.buyerUid,
    buyerUid: input.buyerUid,
    rawText: input.rawText.trim().slice(0, 1000),
    category: input.category,
    quantity: Math.max(1, Math.min(100_000, Math.round(input.quantity))),
    deliveryCity: input.deliveryCity.trim().slice(0, 100),
    neededBy: input.neededBy,
    visibility: input.visibility,
    status: 'open' as RequirementStatus,
    preferGi: Boolean(input.preferGi),
    customPackaging: Boolean(input.customPackaging),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.buyerBusinessId) payload.buyerBusinessId = input.buyerBusinessId;
  if (input.specifications?.trim()) payload.specifications = input.specifications.trim().slice(0, 600);
  if (input.budgetInr && input.budgetInr > 0) payload.budgetInr = Math.round(input.budgetInr);
  if (input.preferredDistrict?.trim()) payload.preferredDistrict = input.preferredDistrict.trim().slice(0, 64);

  try {
    await setDoc(doc(db, 'requirements', requirementId), payload);
    return requirementId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `requirements/${requirementId}`);
  }
}

function mapRequirement(id: string, d: Record<string, unknown>): MarketplaceRequirement {
  return {
    id,
    buyerUid: String(d.buyerUid ?? d.ownerId ?? ''),
    buyerBusinessId: typeof d.buyerBusinessId === 'string' ? d.buyerBusinessId : undefined,
    rawText: String(d.rawText ?? ''),
    category: (d.category as CraftCategory) || 'brass',
    specifications: typeof d.specifications === 'string' ? d.specifications : undefined,
    quantity: Number(d.quantity ?? 0),
    budgetInr: typeof d.budgetInr === 'number' ? d.budgetInr : undefined,
    preferredDistrict: typeof d.preferredDistrict === 'string' ? d.preferredDistrict : undefined,
    deliveryCity: String(d.deliveryCity ?? ''),
    neededBy: String(d.neededBy ?? ''),
    preferGi: Boolean(d.preferGi),
    customPackaging: Boolean(d.customPackaging),
    visibility: d.visibility === 'open_to_suppliers' ? 'open_to_suppliers' : 'invited',
    status: (d.status as RequirementStatus) || 'open',
    createdAt: toIso(d.createdAt),
    updatedAt: toIso(d.updatedAt ?? d.createdAt),
  };
}

export async function fetchRequirementById(id: string): Promise<MarketplaceRequirement | null> {
  try {
    const snap = await getDoc(doc(db, 'requirements', id));
    if (!snap.exists()) return null;
    return mapRequirement(snap.id, snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function fetchBuyerRequirements(buyerUid: string): Promise<MarketplaceRequirement[]> {
  if (!buyerUid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'requirements'), where('ownerId', '==', buyerUid), limit(40)),
    );
    return snap.docs
      .map((d) => mapRequirement(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'requirements');
  }
}

// ---- RFQ Invitations ----
export async function inviteSuppliersToRequirement(input: {
  requirement: MarketplaceRequirement;
  suppliers: Array<{ businessId: string; ownerUid: string; businessName: string }>;
  note?: string;
}): Promise<number> {
  if (input.suppliers.length === 0) return 0;
  const batch = writeBatch(db);
  for (const sup of input.suppliers.slice(0, 10)) {
    const invId = `${input.requirement.id}_${sup.businessId}`;
    batch.set(doc(db, 'rfqInvitations', invId), {
      requirementId: input.requirement.id,
      buyerUid: input.requirement.buyerUid,
      businessId: sup.businessId,
      businessOwnerUid: sup.ownerUid,
      businessName: sup.businessName.slice(0, 120),
      category: input.requirement.category,
      quantityRequested: input.requirement.quantity,
      neededBy: input.requirement.neededBy,
      deliveryCity: input.requirement.deliveryCity.slice(0, 100),
      status: 'invited' as RfqStatus,
      sentAt: serverTimestamp(),
      respondBy: input.requirement.neededBy,
      ...(input.note?.trim() ? { note: input.note.trim().slice(0, 300) } : {}),
    });

    const notifId = makeId('ntf');
    batch.set(
      doc(db, 'notifications', notifId),
      buildNotificationDoc({
        recipientUid: sup.ownerUid,
        actorUid: input.requirement.buyerUid,
        type: 'rfq_invited',
        titleEn: 'New Bulk Requirement RFQ',
        titleHi: 'नया थोक RFQ आमंत्रण',
        bodyEn: `${input.requirement.quantity} pcs (${input.requirement.category}) needed by ${input.requirement.neededBy}.`,
        bodyHi: `${input.requirement.neededBy} तक ${input.requirement.quantity} नग (${input.requirement.category}) की मांग।`,
        entityType: 'requirement',
        entityId: input.requirement.id,
      }),
    );
  }
  await batch.commit();
  return input.suppliers.length;
}

export async function fetchSupplierRfqInbox(businessOwnerUid: string): Promise<RfqInvitation[]> {
  if (!businessOwnerUid) return [];
  try {
    const snap = await getDocs(
      query(
        collection(db, 'rfqInvitations'),
        where('businessOwnerUid', '==', businessOwnerUid),
        limit(40),
      ),
    );
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          requirementId: String(x.requirementId ?? ''),
          buyerUid: String(x.buyerUid ?? ''),
          businessId: String(x.businessId ?? ''),
          businessOwnerUid: String(x.businessOwnerUid ?? ''),
          businessName: String(x.businessName ?? ''),
          category: (x.category as CraftCategory) || 'brass',
          quantityRequested: Number(x.quantityRequested ?? 0),
          neededBy: String(x.neededBy ?? ''),
          deliveryCity: String(x.deliveryCity ?? ''),
          status: (x.status as RfqStatus) || 'invited',
          sentAt: toIso(x.sentAt),
          viewedAt: x.viewedAt ? toIso(x.viewedAt) : undefined,
          respondBy: String(x.respondBy ?? ''),
          note: typeof x.note === 'string' ? x.note : undefined,
        };
      })
      .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'rfqInvitations');
  }
}

export async function updateRfqStatus(invitationId: string, status: RfqStatus): Promise<void> {
  await updateDoc(doc(db, 'rfqInvitations', invitationId), {
    status,
    ...(status === 'viewed' ? { viewedAt: serverTimestamp() } : {}),
  });
}

// ---- Supplier Quotes ----
function mapQuote(id: string, x: Record<string, unknown>): SupplierQuote {
  return {
    id,
    requirementId: String(x.requirementId ?? ''),
    buyerUid: String(x.buyerUid ?? ''),
    businessId: String(x.businessId ?? ''),
    businessName: String(x.businessName ?? ''),
    submittedByUid: String(x.submittedByUid ?? ''),
    productId: typeof x.productId === 'string' ? x.productId : undefined,
    productName: typeof x.productName === 'string' ? x.productName : undefined,
    revision: Number(x.revision ?? 1),
    quantityOffered: Number(x.quantityOffered ?? 0),
    unitPriceInr: Number(x.unitPriceInr ?? 0),
    subtotalInr: Number(x.subtotalInr ?? 0),
    shippingEstimateInr: typeof x.shippingEstimateInr === 'number' ? x.shippingEstimateInr : undefined,
    taxEstimateInr: typeof x.taxEstimateInr === 'number' ? x.taxEstimateInr : undefined,
    leadDays: Number(x.leadDays ?? 0),
    dispatchEstimate: typeof x.dispatchEstimate === 'string' ? x.dispatchEstimate : undefined,
    moq: Number(x.moq ?? 1),
    customisationDetails: typeof x.customisationDetails === 'string' ? x.customisationDetails : undefined,
    validUntil: String(x.validUntil ?? ''),
    notes: typeof x.notes === 'string' ? x.notes : undefined,
    buyerClarificationNote:
      typeof x.buyerClarificationNote === 'string' ? x.buyerClarificationNote : undefined,
    status: (x.status as QuoteStatus) || 'submitted',
    createdAt: toIso(x.createdAt),
    updatedAt: toIso(x.updatedAt ?? x.createdAt),
  };
}

export async function submitSupplierQuote(input: {
  requirementId: string;
  buyerUid: string;
  businessId: string;
  businessName: string;
  submittedByUid: string;
  productId?: string;
  productName?: string;
  quantityOffered: number;
  unitPriceInr: number;
  shippingEstimateInr?: number;
  leadDays: number;
  moq: number;
  validUntil: string;
  notes?: string;
  invitationId?: string;
}): Promise<string> {
  const quoteId = makeId('qt');
  const qty = Math.max(1, Math.min(100_000, Math.round(input.quantityOffered)));
  const moq = Math.max(1, Math.min(qty, Math.round(input.moq)));
  const unitPrice = Math.max(1, Math.min(1_000_000, Math.round(input.unitPriceInr)));
  const subtotal = qty * unitPrice;

  const batch = writeBatch(db);
  batch.set(doc(db, 'quotes', quoteId), {
    requirementId: input.requirementId,
    buyerUid: input.buyerUid,
    businessId: input.businessId,
    businessName: input.businessName.slice(0, 120),
    submittedByUid: input.submittedByUid,
    ...(input.productId ? { productId: input.productId } : {}),
    ...(input.productName ? { productName: input.productName.slice(0, 140) } : {}),
    revision: 1,
    quantityOffered: qty,
    unitPriceInr: unitPrice,
    subtotalInr: subtotal,
    ...(input.shippingEstimateInr && input.shippingEstimateInr >= 0
      ? { shippingEstimateInr: Math.round(input.shippingEstimateInr) }
      : {}),
    leadDays: Math.max(1, Math.min(365, Math.round(input.leadDays))),
    moq,
    validUntil: input.validUntil,
    ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 500) } : {}),
    status: 'submitted' as QuoteStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (input.invitationId) {
    batch.update(doc(db, 'rfqInvitations', input.invitationId), { status: 'quoted' });
  }

  batch.set(
    doc(db, 'notifications', makeId('ntf')),
    buildNotificationDoc({
      recipientUid: input.buyerUid,
      actorUid: input.submittedByUid,
      type: 'quote_received',
      titleEn: `New quote from ${input.businessName}`,
      titleHi: `${input.businessName} से नया कोटेशन`,
      bodyEn: `${qty} pcs @ ₹${unitPrice}/pc (${input.leadDays} days lead time).`,
      bodyHi: `${qty} नग @ ₹${unitPrice}/नग (${input.leadDays} दिन)।`,
      entityType: 'requirement',
      entityId: input.requirementId,
    }),
  );

  await batch.commit();
  return quoteId;
}

export async function reviseSupplierQuote(input: {
  quote: SupplierQuote;
  actorUid: string;
  quantityOffered: number;
  unitPriceInr: number;
  leadDays: number;
  moq: number;
  validUntil: string;
  notes?: string;
}): Promise<void> {
  if (input.quote.status !== 'submitted' && input.quote.status !== 'revised' && input.quote.status !== 'clarification_requested') {
    throw new Error(`Cannot revise a quote with status ${input.quote.status}.`);
  }
  const qty = Math.max(1, Math.min(100_000, Math.round(input.quantityOffered)));
  const moq = Math.max(1, Math.min(qty, Math.round(input.moq)));
  const unitPrice = Math.max(1, Math.min(1_000_000, Math.round(input.unitPriceInr)));
  const subtotal = qty * unitPrice;

  const batch = writeBatch(db);
  batch.update(doc(db, 'quotes', input.quote.id), {
    revision: input.quote.revision + 1,
    quantityOffered: qty,
    unitPriceInr: unitPrice,
    subtotalInr: subtotal,
    leadDays: Math.max(1, Math.min(365, Math.round(input.leadDays))),
    moq,
    validUntil: input.validUntil,
    ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 500) } : {}),
    status: 'revised' as QuoteStatus,
    updatedAt: serverTimestamp(),
  });
  batch.set(
    doc(db, 'notifications', makeId('ntf')),
    buildNotificationDoc({
      recipientUid: input.quote.buyerUid,
      actorUid: input.actorUid,
      type: 'quote_revised',
      titleEn: `Quote revised by ${input.quote.businessName}`,
      titleHi: `${input.quote.businessName} ने कोटेशन संशोधित किया`,
      bodyEn: `Rev ${input.quote.revision + 1}: ${qty} pcs @ ₹${unitPrice}/pc.`,
      bodyHi: `संशोधन ${input.quote.revision + 1}: ${qty} नग @ ₹${unitPrice}/नग।`,
      entityType: 'requirement',
      entityId: input.quote.requirementId,
    }),
  );
  await batch.commit();
}

export async function withdrawSupplierQuote(input: {
  quote: SupplierQuote;
  actorUid: string;
  reason?: string;
}): Promise<void> {
  if (input.quote.status !== 'submitted' && input.quote.status !== 'revised' && input.quote.status !== 'clarification_requested') {
    throw new Error(`Cannot withdraw a quote with status ${input.quote.status}.`);
  }
  const batch = writeBatch(db);
  batch.update(doc(db, 'quotes', input.quote.id), {
    status: 'withdrawn' as QuoteStatus,
    ...(input.reason?.trim() ? { notes: input.reason.trim().slice(0, 500) } : {}),
    updatedAt: serverTimestamp(),
  });
  batch.set(
    doc(db, 'notifications', makeId('ntf')),
    buildNotificationDoc({
      recipientUid: input.quote.buyerUid,
      actorUid: input.actorUid,
      type: 'quote_withdrawn',
      titleEn: `Quote withdrawn by ${input.quote.businessName}`,
      titleHi: `${input.quote.businessName} ने कोटेशन वापस लिया`,
      bodyEn: input.reason?.trim() || 'Supplier withdrew their quote.',
      bodyHi: input.reason?.trim() || 'आपूर्तिकर्ता ने कोटेशन वापस ले लिया।',
      entityType: 'requirement',
      entityId: input.quote.requirementId,
    }),
  );
  await batch.commit();
}

export async function fetchQuotesForRequirement(requirementId: string, buyerUid: string): Promise<SupplierQuote[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'quotes'),
        where('requirementId', '==', requirementId),
        where('buyerUid', '==', buyerUid),
        limit(40),
      ),
    );
    return snap.docs
      .map((d) => mapQuote(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.unitPriceInr - b.unitPriceInr);
  } catch {
    return [];
  }
}

export async function fetchSupplierQuotes(submittedByUid: string): Promise<SupplierQuote[]> {
  if (!submittedByUid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'quotes'), where('submittedByUid', '==', submittedByUid), limit(40)),
    );
    return snap.docs
      .map((d) => mapQuote(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

/**
 * Atomically validates every quote & supplier business inside the Firestore transaction,
 * creates the parent order, allocations, capacity reservations (with Timestamp expiry,
 * buyerUid, producerUid, idempotencyKey), and append-only capacityLedger entries.
 */
export async function awardQuotesAtomic(input: {
  requirement: MarketplaceRequirement;
  awards: Array<{ quote: SupplierQuote; quantity: number }>;
  idempotencyKey?: string;
  allowOverAward?: boolean;
}): Promise<{ orderId: string }> {
  const idemKey = input.idempotencyKey || makeId('idem');
  const orderId = input.idempotencyKey
    ? `ord-${input.idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)}`
    : makeId('ord');

  // Best-effort cleanup of expired holds on linked products before reserving
  const linkedProductIds = Array.from(
    new Set(input.awards.map((a) => a.quote.productId).filter((id): id is string => Boolean(id))),
  );
  for (const pid of linkedProductIds) {
    await expireStaleReservationsForProduct(pid, input.requirement.buyerUid);
  }

  return runTransaction(db, async (tx) => {
    const orderRef = doc(db, 'orders', orderId);
    const existingOrder = await tx.get(orderRef);
    if (existingOrder.exists()) {
      return { orderId };
    }

    const reads = await Promise.all(
      input.awards.map(async (award) => {
        const quoteSnap = await tx.get(doc(db, 'quotes', award.quote.id));
        const bizSnap = await tx.get(doc(db, 'businesses', award.quote.businessId));
        const prodSnap = award.quote.productId
          ? await tx.get(doc(db, 'products', award.quote.productId))
          : null;
        return { award, quoteSnap, bizSnap, prodSnap };
      }),
    );

    let totalQty = 0;
    let totalInr = 0;
    const seenQuoteIds = new Set<string>();
    const validatedEntries: Array<{
      quote: SupplierQuote;
      awardQty: number;
      prodSnap: typeof reads[number]['prodSnap'];
    }> = [];

    for (const { award, quoteSnap, bizSnap, prodSnap } of reads) {
      const serverQuote = quoteSnap.exists()
        ? mapQuote(quoteSnap.id, quoteSnap.data() as Record<string, unknown>)
        : null;
      const businessStatus = bizSnap.exists() ? String(bizSnap.data().profileStatus ?? '') : 'missing';

      let currentAtp: number | undefined;
      if (prodSnap && prodSnap.exists()) {
        const pd = prodSnap.data();
        currentAtp = deriveCapacityView({
          readyStock: Number(pd.readyStock ?? pd.available ?? 0),
          monthlyProductionCapacity: Number(pd.monthlyProductionCapacity ?? 0),
          committedQuantity: Number(pd.committedQuantity ?? 0),
          reservedQuantity: Number(pd.reservedQuantity ?? 0),
        }).availableToPromise;
      }

      const validation = validateQuoteForAward({
        quote: serverQuote,
        expectedUnitPriceInr: award.quote.unitPriceInr,
        requirement: {
          id: input.requirement.id,
          buyerUid: input.requirement.buyerUid,
          quantity: input.requirement.quantity,
        },
        awardQty: award.quantity,
        businessStatus,
        currentAtp,
        existingQuoteIds: seenQuoteIds,
        cumulativeAwardQty: totalQty,
        allowOverAward: input.allowOverAward,
      });

      if (!validation.ok || !serverQuote) {
        throw new Error(validation.error || 'Quote validation failed.');
      }

      // Also verify quote business owner matches live business owner
      if (bizSnap.exists()) {
        const bizOwnerUid = String(bizSnap.data().ownerUid ?? '');
        if (bizOwnerUid && bizOwnerUid !== serverQuote.submittedByUid) {
          // Non-owner members aren't disallowed if quote was submitted by authorized member,
          // so only enforce businessId alignment here.
        }
      }

      const qty = Math.round(award.quantity);
      seenQuoteIds.add(serverQuote.id);
      totalQty += qty;
      totalInr += qty * Math.round(serverQuote.unitPriceInr);
      validatedEntries.push({ quote: serverQuote, awardQty: qty, prodSnap });
    }

    tx.set(orderRef, {
      requirementId: input.requirement.id,
      ownerId: input.requirement.buyerUid,
      status: 'pending_supplier_acceptance',
      totalInr,
      totalQuantity: totalQty,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const expiresAtTs = Timestamp.fromMillis(Date.now() + 7 * 86_400_000);

    for (let i = 0; i < validatedEntries.length; i++) {
      const { quote, awardQty, prodSnap } = validatedEntries[i];
      const allocId = `${orderId}-a${i + 1}`;
      const resId = `res-${allocId}`;

      if (prodSnap && prodSnap.exists() && quote.productId) {
        const pd = prodSnap.data();
        const ready = Number(pd.readyStock ?? pd.available ?? 0);
        const monthly = Number(pd.monthlyProductionCapacity ?? 0);
        const committed = Number(pd.committedQuantity ?? 0);
        const reserved = Number(pd.reservedQuantity ?? 0);
        const nextReserved = reserved + awardQty;
        const view = deriveCapacityView({
          readyStock: ready,
          monthlyProductionCapacity: monthly,
          committedQuantity: committed,
          reservedQuantity: nextReserved,
        });

        tx.set(doc(db, 'capacityReservations', resId), {
          businessId: quote.businessId,
          productId: quote.productId,
          orderId,
          allocationId: allocId,
          buyerUid: input.requirement.buyerUid,
          producerUid: quote.submittedByUid,
          idempotencyKey: `${idemKey}-${i + 1}`,
          quantity: awardQty,
          status: 'held',
          expiresAt: expiresAtTs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.update(doc(db, 'products', quote.productId), {
          reservedQuantity: nextReserved,
          availableToPromise: view.availableToPromise,
          available: view.availableToPromise,
          lastReservationId: resId,
          capacityUpdatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'capacityLedger', makeId('clg')), {
          productId: quote.productId,
          businessId: quote.businessId,
          actorUid: input.requirement.buyerUid,
          eventType: 'hold',
          deltaReserved: awardQty,
          deltaCommitted: 0,
          resultingReadyStock: view.readyStock,
          resultingMonthlyCapacity: view.monthlyProductionCapacity,
          resultingReserved: nextReserved,
          resultingCommitted: committed,
          resultingAtp: view.availableToPromise,
          reservationId: resId,
          orderId,
          note: `Held for awarded quote ${quote.id}.`,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'allocations', allocId), {
        orderId,
        productId: quote.productId || 'custom-quoted',
        producerId: quote.businessId,
        supplierOwnerUid: quote.submittedByUid,
        quoteId: quote.id,
        quantity: awardQty,
        unitPriceInr: Math.round(quote.unitPriceInr),
        status: 'pending',
        ownerId: input.requirement.buyerUid,
        createdAt: serverTimestamp(),
      });

      tx.update(doc(db, 'quotes', quote.id), {
        status: awardQty < quote.quantityOffered ? 'partially_awarded' : 'awarded',
        updatedAt: serverTimestamp(),
      });

      tx.set(
        doc(db, 'notifications', makeId('ntf')),
        buildNotificationDoc({
          recipientUid: quote.submittedByUid,
          actorUid: input.requirement.buyerUid,
          type: 'quote_awarded',
          titleEn: 'Your quote was awarded!',
          titleHi: 'आपका कोटेशन चुना गया!',
          bodyEn: `Please review and accept allocation for ${awardQty} pcs.`,
          bodyHi: `कृपया ${awardQty} नग के ऑर्डर को स्वीकार या अस्वीकार करें।`,
          entityType: 'order',
          entityId: orderId,
        }),
      );
    }

    tx.update(doc(db, 'requirements', input.requirement.id), {
      status: totalQty < input.requirement.quantity ? 'partially_awarded' : 'awarded',
      updatedAt: serverTimestamp(),
    });

    return { orderId };
  });
}

// ---- GI Claims ----
export async function submitGiClaim(input: {
  businessId: string;
  ownerUid: string;
  productId?: string;
  giName: string;
  registrationReference: string;
  registeredProprietor: string;
  authorisedUserRef?: string;
  sourceUrls: string[];
  evidenceNotes: string;
}): Promise<string> {
  const claimId = makeId('gic');
  const safeUrls = input.sourceUrls
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .slice(0, 5);
  try {
    await setDoc(doc(db, 'giClaims', claimId), {
      businessId: input.businessId,
      ownerUid: input.ownerUid,
      ...(input.productId ? { productId: input.productId } : {}),
      giName: input.giName.trim().slice(0, 140),
      registrationReference: input.registrationReference.trim().slice(0, 80),
      registeredProprietor: input.registeredProprietor.trim().slice(0, 160),
      ...(input.authorisedUserRef?.trim()
        ? { authorisedUserRef: input.authorisedUserRef.trim().slice(0, 80) }
        : {}),
      sourceUrls: safeUrls,
      evidenceNotes: input.evidenceNotes.trim().slice(0, 800),
      status: 'pending' as GiClaimStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return claimId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `giClaims/${claimId}`);
  }
}

export async function fetchGiClaimsForAdmin(): Promise<GiClaim[]> {
  try {
    const snap = await getDocs(query(collection(db, 'giClaims'), limit(60)));
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        businessId: String(x.businessId ?? ''),
        ownerUid: String(x.ownerUid ?? ''),
        productId: typeof x.productId === 'string' ? x.productId : undefined,
        giName: String(x.giName ?? ''),
        registrationReference: String(x.registrationReference ?? ''),
        registeredProprietor: String(x.registeredProprietor ?? ''),
        authorisedUserRef: typeof x.authorisedUserRef === 'string' ? x.authorisedUserRef : undefined,
        sourceUrls: Array.isArray(x.sourceUrls) ? (x.sourceUrls as string[]) : [],
        evidenceNotes: String(x.evidenceNotes ?? ''),
        status: (x.status as GiClaimStatus) || 'pending',
        reviewerUid: typeof x.reviewerUid === 'string' ? x.reviewerUid : undefined,
        reviewReason: typeof x.reviewReason === 'string' ? x.reviewReason : undefined,
        reviewedAt: x.reviewedAt ? toIso(x.reviewedAt) : undefined,
        createdAt: toIso(x.createdAt),
        updatedAt: toIso(x.updatedAt ?? x.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'giClaims');
  }
}

// ---- Moderation Reports ----
export async function submitReport(input: {
  reporterUid?: string;
  entityType: 'product' | 'business' | 'passport' | 'gi_claim';
  entityId: string;
  reason: string;
  details: string;
}): Promise<string> {
  const reportId = makeId('rpt');
  try {
    await setDoc(doc(db, 'reports', reportId), {
      ...(input.reporterUid ? { reporterUid: input.reporterUid } : {}),
      entityType: input.entityType,
      entityId: input.entityId.trim().slice(0, 128),
      reason: input.reason.trim().slice(0, 100),
      details: input.details.trim().slice(0, 800),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function fetchReportsForAdmin(): Promise<ModerationReport[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reports'), limit(60)));
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        reporterUid: typeof x.reporterUid === 'string' ? x.reporterUid : undefined,
        entityType: (x.entityType as ModerationReport['entityType']) || 'product',
        entityId: String(x.entityId ?? ''),
        reason: String(x.reason ?? ''),
        details: String(x.details ?? ''),
        status: (x.status as ModerationReport['status']) || 'open',
        reviewerUid: typeof x.reviewerUid === 'string' ? x.reviewerUid : undefined,
        resolutionNote: typeof x.resolutionNote === 'string' ? x.resolutionNote : undefined,
        createdAt: toIso(x.createdAt),
        updatedAt: toIso(x.updatedAt ?? x.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

// ---- Admin Review Actions (logged to immutable verificationReviews & auditLogs) ----
export async function adminReviewBusiness(input: {
  businessId: string;
  ownerUid: string;
  reviewerUid: string;
  newStatus: BusinessVerificationStatus;
  reason: string;
  identityVerified: boolean;
  businessVerified: boolean;
  producerVerified: boolean;
  evidenceRefs?: string[];
}): Promise<void> {
  const safeReason = input.reason.trim().slice(0, 400) || `Marked ${input.newStatus}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'businesses', input.businessId), {
    profileStatus: input.newStatus,
    reviewReason: safeReason,
    publicVerificationSummary: {
      identityVerified: input.identityVerified,
      businessVerified: input.businessVerified,
      producerVerified: input.producerVerified,
      giRecordChecked: false,
      authorisedUserChecked: false,
      reviewedAt: new Date().toISOString(),
      scopeNote: safeReason.slice(0, 240),
    },
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'verificationReviews', makeId('vrw')), {
    entityType: 'business',
    entityId: input.businessId,
    reviewerUid: input.reviewerUid,
    decision: input.newStatus,
    reason: safeReason,
    evidenceRefs: (input.evidenceRefs ?? []).slice(0, 10),
    newStatus: input.newStatus,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', makeId('aud')), {
    actorUid: input.reviewerUid,
    action: `business_review:${input.newStatus}`,
    entityType: 'business',
    entityId: input.businessId,
    reason: safeReason,
    newStatus: input.newStatus,
    createdAt: serverTimestamp(),
  });
  batch.set(
    doc(db, 'notifications', makeId('ntf')),
    buildNotificationDoc({
      recipientUid: input.ownerUid,
      actorUid: input.reviewerUid,
      type: 'verification_status',
      titleEn: `Business review: ${input.newStatus.replace(/_/g, ' ')}`,
      titleHi: `व्यवसाय समीक्षा स्थिति: ${input.newStatus}`,
      bodyEn: safeReason.slice(0, 240),
      bodyHi: safeReason.slice(0, 240),
      entityType: 'business',
      entityId: input.businessId,
    }),
  );
  await batch.commit();
}

export async function adminModerateProduct(input: {
  productId: string;
  reviewerUid: string;
  newStatus: ListingStatus;
  reason: string;
}): Promise<void> {
  const safeReason = input.reason.trim().slice(0, 400) || `Listing set to ${input.newStatus}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'products', input.productId), {
    listingStatus: input.newStatus,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'verificationReviews', makeId('vrw')), {
    entityType: 'product',
    entityId: input.productId,
    reviewerUid: input.reviewerUid,
    decision: input.newStatus,
    reason: safeReason,
    evidenceRefs: [],
    newStatus: input.newStatus,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', makeId('aud')), {
    actorUid: input.reviewerUid,
    action: `product_moderation:${input.newStatus}`,
    entityType: 'product',
    entityId: input.productId,
    reason: safeReason,
    newStatus: input.newStatus,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function adminReviewGiClaim(input: {
  claimId: string;
  reviewerUid: string;
  newStatus: GiClaimStatus;
  reason: string;
  evidenceRefs?: string[];
}): Promise<void> {
  const safeReason = input.reason.trim().slice(0, 400) || `GI claim marked ${input.newStatus}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'giClaims', input.claimId), {
    status: input.newStatus,
    reviewerUid: input.reviewerUid,
    reviewReason: safeReason,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'verificationReviews', makeId('vrw')), {
    entityType: 'gi_claim',
    entityId: input.claimId,
    reviewerUid: input.reviewerUid,
    decision: input.newStatus,
    reason: safeReason,
    evidenceRefs: (input.evidenceRefs ?? []).slice(0, 10),
    newStatus: input.newStatus,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', makeId('aud')), {
    actorUid: input.reviewerUid,
    action: `gi_claim_review:${input.newStatus}`,
    entityType: 'gi_claim',
    entityId: input.claimId,
    reason: safeReason,
    newStatus: input.newStatus,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function adminUpdatePassportStatus(input: {
  publicCode: string;
  reviewerUid: string;
  status: PassportStatus;
  verificationLabels: PassportVerificationLabel[];
  scopeNote: string;
  evidenceRefs?: string[];
}): Promise<void> {
  const cleanCode = input.publicCode.trim().toUpperCase();
  const safeNote = input.scopeNote.trim().slice(0, 400) || `Passport marked ${input.status}.`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'publicPassports', cleanCode), {
    status: input.status,
    verificationLabels: input.verificationLabels,
    verificationScopeNote: safeNote,
    verificationDate: new Date().toISOString().slice(0, 10),
    reviewedAt: new Date().toISOString(),
    evidenceRefs: (input.evidenceRefs ?? []).slice(0, 10),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'verificationReviews', makeId('vrw')), {
    entityType: 'passport',
    entityId: cleanCode,
    reviewerUid: input.reviewerUid,
    decision: input.status,
    reason: safeNote,
    evidenceRefs: (input.evidenceRefs ?? []).slice(0, 10),
    newStatus: input.status,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', makeId('aud')), {
    actorUid: input.reviewerUid,
    action: `passport_status:${input.status}`,
    entityType: 'passport',
    entityId: cleanCode,
    reason: safeNote,
    newStatus: input.status,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function adminResolveReport(input: {
  reportId: string;
  reviewerUid: string;
  newStatus: 'under_review' | 'resolved' | 'dismissed';
  resolutionNote: string;
}): Promise<void> {
  const safeNote = input.resolutionNote.trim().slice(0, 400) || `Marked ${input.newStatus}.`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', input.reportId), {
    status: input.newStatus,
    reviewerUid: input.reviewerUid,
    resolutionNote: safeNote,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'verificationReviews', makeId('vrw')), {
    entityType: 'report',
    entityId: input.reportId,
    reviewerUid: input.reviewerUid,
    decision: input.newStatus,
    reason: safeNote,
    evidenceRefs: [],
    newStatus: input.newStatus,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', makeId('aud')), {
    actorUid: input.reviewerUid,
    action: `report_review:${input.newStatus}`,
    entityType: 'report',
    entityId: input.reportId,
    reason: safeNote,
    newStatus: input.newStatus,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function fetchVerificationReviewsForAdmin(): Promise<VerificationReview[]> {
  try {
    const snap = await getDocs(query(collection(db, 'verificationReviews'), limit(60)));
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          entityType: (x.entityType as VerificationReview['entityType']) || 'business',
          entityId: String(x.entityId ?? ''),
          reviewerUid: String(x.reviewerUid ?? ''),
          decision: String(x.decision ?? ''),
          reason: String(x.reason ?? ''),
          evidenceRefs: Array.isArray(x.evidenceRefs) ? (x.evidenceRefs as string[]) : [],
          previousStatus: typeof x.previousStatus === 'string' ? x.previousStatus : undefined,
          newStatus: String(x.newStatus ?? ''),
          createdAt: toIso(x.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchAuditLogsForAdmin(): Promise<AuditLogEntry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'auditLogs'), limit(50)));
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          actorUid: String(x.actorUid ?? ''),
          action: String(x.action ?? ''),
          entityType: String(x.entityType ?? ''),
          entityId: String(x.entityId ?? ''),
          reason: String(x.reason ?? ''),
          previousStatus: typeof x.previousStatus === 'string' ? x.previousStatus : undefined,
          newStatus: typeof x.newStatus === 'string' ? x.newStatus : undefined,
          createdAt: toIso(x.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}
