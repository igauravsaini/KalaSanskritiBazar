/**
 * Firestore Security Rules Emulator Test Suite
 *
 * Prerequisite (local or CI with Java 21):
 *   bun add -D @firebase/rules-unit-testing
 *   bun run test:rules
 *
 * Verifies P0/P1 authorization invariants directly against /firestore.rules.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'kalasanskriti-rules-test';
const ADMIN_EMAIL = 'hurtgamers38@gmail.com';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

async function seedBaseFixtures() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'businesses/biz_1'), {
      businessId: 'biz_1',
      ownerUid: 'seller_1',
      businessType: 'artisan',
      displayName: 'Kashi Loom Works',
      slug: 'kashi-loom-works',
      publicDescription: 'Handloom weaving cluster workshop',
      categories: ['banarasi'],
      district: 'Varanasi',
      state: 'Uttar Pradesh',
      supplierRole: 'producer',
      publicVerificationSummary: {
        identityStatus: 'not_verified',
        businessStatus: 'not_verified',
        giStatus: 'not_verified',
        labels: ['not_verified'],
      },
      profileStatus: 'approved',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'products/prod_1'), {
      id: 'prod_1',
      businessId: 'biz_1',
      ownerUid: 'seller_1',
      createdBy: 'seller_1',
      name: 'Banarasi Silk Stole',
      category: 'banarasi',
      district: 'Varanasi',
      state: 'Uttar Pradesh',
      priceInr: 1200,
      minimumOrderQuantity: 5,
      readyStock: 40,
      monthlyProductionCapacity: 60,
      committedQuantity: 0,
      reservedQuantity: 0,
      availableToPromise: 100,
      leadDays: 10,
      listingStatus: 'active',
      isSampleData: false,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'allocations/alloc_1'), {
      orderId: 'order_1',
      ownerId: 'buyer_1',
      buyerUid: 'buyer_1',
      supplierOwnerUid: 'seller_1',
      businessId: 'biz_1',
      productId: 'prod_1',
      quantity: 10,
      unitPriceInr: 1200,
      status: 'pending',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'quotes/quote_1'), {
      requirementId: 'req_1',
      buyerUid: 'buyer_1',
      businessId: 'biz_1',
      businessName: 'Kashi Loom Works',
      submittedByUid: 'seller_1',
      revision: 1,
      quantityOffered: 50,
      unitPriceInr: 1100,
      subtotalInr: 55000,
      leadDays: 12,
      moq: 5,
      validUntil: '2027-02-01',
      status: 'submitted',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'batches/KSB-PRIV-1'), {
      publicCode: 'KSB-PRIV-1',
      orderId: 'order_1',
      ownerId: 'buyer_1',
      supplierOwnerUid: 'seller_1',
      businessId: 'biz_1',
      isSampleData: false,
      createdAt: Timestamp.now(),
    });

    await setDoc(doc(db, 'publicPassports/KSB-PRIV-1'), {
      publicCode: 'KSB-PRIV-1',
      batchNumber: 'B-001',
      productName: 'Banarasi Silk Stole',
      category: 'banarasi',
      productTypes: ['gi'],
      originDistrict: 'Varanasi',
      originState: 'Uttar Pradesh',
      businessPublicName: 'Kashi Loom Works',
      verificationLabels: ['not_verified'],
      verificationScopeNote: 'Sample scope note',
      status: 'active',
      isSampleData: false,
      updatedAt: Timestamp.now(),
    });
  });
}

describe('Firestore Security Rules (P0/P1 invariants)', () => {
  it('blocks self-admin escalation on /users and /admins', async () => {
    const buyer = testEnv.authenticatedContext('buyer_1', { email: 'b@example.com' }).firestore();
    await assertFails(setDoc(doc(buyer, 'admins/buyer_1'), { enabled: true }));
    await assertFails(
      setDoc(doc(buyer, 'users/buyer_1'), {
        uid: 'buyer_1',
        displayName: 'Attacker',
        email: 'b@example.com',
        provider: 'password',
        role: 'admin',
        preferredLang: 'en',
        loginCount: 1,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      }),
    );
  });

  it('prevents buyer from accepting own allocation; allows assigned supplier only', async () => {
    await seedBaseFixtures();
    const buyer = testEnv.authenticatedContext('buyer_1').firestore();
    const supplier = testEnv.authenticatedContext('seller_1').firestore();
    const otherSupplier = testEnv.authenticatedContext('seller_2').firestore();

    await assertFails(updateDoc(doc(buyer, 'allocations/alloc_1'), { status: 'accepted', updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(doc(otherSupplier, 'allocations/alloc_1'), { status: 'accepted', updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(
      updateDoc(doc(supplier, 'allocations/alloc_1'), { status: 'accepted', updatedAt: serverTimestamp() }),
    );
  });

  it('blocks open signed-in product capacity tampering without matching capacityReservations write', async () => {
    await seedBaseFixtures();
    const buyer = testEnv.authenticatedContext('buyer_1').firestore();

    await assertFails(
      updateDoc(doc(buyer, 'products/prod_1'), {
        reservedQuantity: 99,
        availableToPromise: 1,
        updatedAt: serverTimestamp(),
      }),
    );

    const batch = writeBatch(buyer);
    const resRef = doc(buyer, 'capacityReservations/res_1');
    batch.set(resRef, {
      businessId: 'biz_1',
      productId: 'prod_1',
      buyerUid: 'buyer_1',
      producerUid: 'seller_1',
      orderId: 'order_1',
      allocationId: 'alloc_1',
      quantity: 10,
      status: 'held',
      idempotencyKey: 'idem_1',
      expiresAt: Timestamp.fromMillis(Date.now() + 86_400_000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(buyer, 'products/prod_1'), {
      reservedQuantity: 10,
      availableToPromise: 90,
      lastReservationId: 'res_1',
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());
  });

  it('blocks buyer from mutating supplier quote price or quantity', async () => {
    await seedBaseFixtures();
    const buyer = testEnv.authenticatedContext('buyer_1').firestore();
    await assertFails(
      updateDoc(doc(buyer, 'quotes/quote_1'), {
        unitPriceInr: 10,
        quantityOffered: 500,
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('blocks non-owner businessMembers owner role spoofing', async () => {
    await seedBaseFixtures();
    const attacker = testEnv.authenticatedContext('attacker_1').firestore();
    await assertFails(
      setDoc(doc(attacker, 'businessMembers/biz_1_attacker_1'), {
        businessId: 'biz_1',
        uid: 'attacker_1',
        memberRole: 'owner',
        status: 'active',
        invitedBy: 'attacker_1',
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('scopes capacityReservations read to participants and blocks unrelated users', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'capacityReservations/res_private'), {
        businessId: 'biz_1',
        productId: 'prod_1',
        buyerUid: 'buyer_1',
        producerUid: 'seller_1',
        orderId: 'order_1',
        allocationId: 'alloc_1',
        quantity: 5,
        status: 'held',
        idempotencyKey: 'idem_priv',
        expiresAt: Timestamp.fromMillis(Date.now() + 3_600_000),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });

    const buyer = testEnv.authenticatedContext('buyer_1').firestore();
    const stranger = testEnv.authenticatedContext('stranger_1').firestore();
    await assertSucceeds(getDoc(doc(buyer, 'capacityReservations/res_private')));
    await assertFails(getDoc(doc(stranger, 'capacityReservations/res_private')));
  });

  it('protects private batches while allowing single-code publicPassports read and blocking list', async () => {
    await seedBaseFixtures();
    const anon = testEnv.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(anon, 'batches/KSB-PRIV-1')));
    await assertSucceeds(getDoc(doc(anon, 'publicPassports/KSB-PRIV-1')));
    await assertFails(getDocs(collection(anon, 'publicPassports')));
  });

  it('blocks client creation of verified or revoked publicPassports and allows admin revoke', async () => {
    await seedBaseFixtures();
    const buyer = testEnv.authenticatedContext('buyer_1').firestore();
    await assertFails(
      setDoc(doc(buyer, 'publicPassports/KSB-FAKE-1'), {
        publicCode: 'KSB-FAKE-1',
        batchNumber: 'B-FAKE',
        productName: 'Fake GI Item',
        category: 'banarasi',
        productTypes: ['gi'],
        originDistrict: 'Varanasi',
        originState: 'Uttar Pradesh',
        businessPublicName: 'Test',
        verificationLabels: ['gi_registration_checked'],
        verificationScopeNote: 'Claimed verified',
        status: 'active',
        isSampleData: false,
        updatedAt: serverTimestamp(),
      }),
    );

    await assertFails(
      setDoc(doc(buyer, 'publicPassports/KSB-FAKE-2'), {
        publicCode: 'KSB-FAKE-2',
        batchNumber: 'B-FAKE-2',
        productName: 'Revoked Spoof',
        category: 'banarasi',
        productTypes: ['gi'],
        originDistrict: 'Varanasi',
        originState: 'Uttar Pradesh',
        businessPublicName: 'Test',
        verificationLabels: ['not_verified'],
        verificationScopeNote: 'Note',
        status: 'revoked',
        isSampleData: false,
        updatedAt: serverTimestamp(),
      }),
    );

    const admin = testEnv
      .authenticatedContext('admin_1', { email: ADMIN_EMAIL, email_verified: true })
      .firestore();
    await assertSucceeds(
      updateDoc(doc(admin, 'publicPassports/KSB-PRIV-1'), {
        status: 'revoked',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('blocks cross-user event spoofing and notification impersonation', async () => {
    await seedBaseFixtures();
    const attacker = testEnv.authenticatedContext('attacker_1').firestore();

    await assertFails(
      setDoc(doc(attacker, 'batches/KSB-PRIV-1/events/evt_bad'), {
        eventType: 'dispatched',
        actorUid: 'seller_1',
        note: 'Spoofed dispatch',
        createdAt: serverTimestamp(),
      }),
    );

    await assertFails(
      setDoc(doc(attacker, 'publicPassports/KSB-PRIV-1/events/evt_bad'), {
        eventType: 'dispatched',
        actorUid: 'attacker_1',
        note: 'Unauthorized public event',
        createdAt: serverTimestamp(),
      }),
    );

    await assertFails(
      setDoc(doc(attacker, 'notifications/notif_bad'), {
        recipientUid: 'buyer_1',
        actorUid: 'seller_1',
        type: 'order_update',
        titleEn: 'Fake',
        titleHi: 'नकली',
        bodyEn: 'Spoofed',
        bodyHi: 'नकली',
        entityType: 'order',
        entityId: 'order_1',
        read: false,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('enforces append-only immutability on capacityLedger and verificationReviews', async () => {
    const admin = testEnv
      .authenticatedContext('admin_1', { email: ADMIN_EMAIL, email_verified: true })
      .firestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'capacityLedger/led_1'), {
        productId: 'prod_1',
        businessId: 'biz_1',
        eventType: 'owner_adjustment',
        deltaReserved: 0,
        deltaCommitted: 0,
        actorUid: 'seller_1',
        createdAt: Timestamp.now(),
      });
      await setDoc(doc(ctx.firestore(), 'verificationReviews/rev_1'), {
        entityType: 'business',
        entityId: 'biz_1',
        reviewerUid: 'admin_1',
        decision: 'approved',
        createdAt: Timestamp.now(),
      });
    });

    await assertFails(updateDoc(doc(admin, 'capacityLedger/led_1'), { deltaReserved: 5 }));
    await assertFails(updateDoc(doc(admin, 'verificationReviews/rev_1'), { decision: 'rejected' }));
  });
});
