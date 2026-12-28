/**
 * Idempotent Legacy Record Backfill Script (Dry-Run by Default)
 *
 * Audits legacy Firestore documents (`products`, `businesses`, `orders`,
 * `batches`, `publicPassports`), fills safe defaults where unambiguous, and
 * marks unowned/incomplete legacy records `needs_review` without deleting data
 * or breaking existing `/p/:code` QR links.
 *
 * Usage (requires Firebase Admin credentials in GOOGLE_APPLICATION_CREDENTIALS):
 *   DRY_RUN=true  npx tsx scripts/migrate-legacy-records.ts   # inspect only (default)
 *   DRY_RUN=false npx tsx scripts/migrate-legacy-records.ts   # apply safe updates
 *
 * Optional env:
 *   FIREBASE_PROJECT_ID=thermal-granite-cdrm3
 *   FIRESTORE_DATABASE_ID=ai-studio-94b3e51f-063b-4014-a26b-a8176410ec74
 */

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const DRY_RUN = process.env.DRY_RUN !== 'false';
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'thermal-granite-cdrm3';
const DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || 'ai-studio-94b3e51f-063b-4014-a26b-a8176410ec74';

initializeApp({
  credential: applicationDefault(),
  projectId: PROJECT_ID,
});

const db = getFirestore(DATABASE_ID);

interface SummaryStats {
  scanned: number;
  updated: number;
  flaggedNeedsReview: number;
  skipped: number;
}

function emptyStats(): SummaryStats {
  return { scanned: 0, updated: 0, flaggedNeedsReview: 0, skipped: 0 };
}

async function applyPatch(
  ref: FirebaseFirestore.DocumentReference,
  patch: Record<string, unknown>,
  reason: string,
  stats: SummaryStats,
  flagged = false,
) {
  if (flagged) stats.flaggedNeedsReview += 1;
  if (DRY_RUN) {
    console.log(`[DRY_RUN] ${ref.path} <- ${JSON.stringify(patch)} (${reason})`);
    return;
  }
  await ref.set(
    {
      ...patch,
      migratedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  stats.updated += 1;
}

async function migrateBusinesses(): Promise<SummaryStats> {
  const stats = emptyStats();
  const snap = await db.collection('businesses').get();
  for (const d of snap.docs) {
    stats.scanned += 1;
    const data = d.data();
    const patch: Record<string, unknown> = {};
    let flagged = false;

    if (!data.ownerUid || typeof data.ownerUid !== 'string') {
      patch.migrationStatus = 'needs_review';
      patch.migrationReason = 'missing_ownerUid';
      flagged = true;
    }
    if (!data.publicVerificationSummary) {
      patch.publicVerificationSummary = {
        identityStatus: 'not_verified',
        businessStatus: 'not_verified',
        giStatus: 'not_verified',
        labels: ['not_verified'],
      };
    }
    if (Object.keys(patch).length > 0) {
      await applyPatch(d.ref, patch, 'normalize business record', stats, flagged);
    } else {
      stats.skipped += 1;
    }
  }
  return stats;
}

async function migrateProducts(): Promise<SummaryStats> {
  const stats = emptyStats();
  const snap = await db.collection('products').get();
  for (const d of snap.docs) {
    stats.scanned += 1;
    const data = d.data();
    const patch: Record<string, unknown> = {};
    let flagged = false;

    const isSample = Boolean(data.isSampleData);
    if (!isSample && (!data.ownerUid || !data.businessId)) {
      patch.migrationStatus = 'needs_review';
      patch.migrationReason = 'live_product_missing_owner_or_business';
      flagged = true;
    }
    if (typeof data.reservedQuantity !== 'number') patch.reservedQuantity = 0;
    if (typeof data.committedQuantity !== 'number') patch.committedQuantity = 0;
    if (typeof data.readyStock !== 'number') patch.readyStock = Math.max(0, Number(data.available ?? 0));
    if (typeof data.monthlyProductionCapacity !== 'number') patch.monthlyProductionCapacity = 0;

    const ready = typeof patch.readyStock === 'number' ? patch.readyStock : Number(data.readyStock ?? 0);
    const monthly =
      typeof patch.monthlyProductionCapacity === 'number'
        ? patch.monthlyProductionCapacity
        : Number(data.monthlyProductionCapacity ?? 0);
    const reserved =
      typeof patch.reservedQuantity === 'number' ? patch.reservedQuantity : Number(data.reservedQuantity ?? 0);
    const committed =
      typeof patch.committedQuantity === 'number' ? patch.committedQuantity : Number(data.committedQuantity ?? 0);
    if (typeof data.availableToPromise !== 'number') {
      patch.availableToPromise = Math.max(0, ready + monthly - reserved - committed);
    }

    if (Object.keys(patch).length > 0) {
      await applyPatch(d.ref, patch, 'backfill ATP & ownership audit fields', stats, flagged);
    } else {
      stats.skipped += 1;
    }
  }
  return stats;
}

async function migrateOrders(): Promise<SummaryStats> {
  const stats = emptyStats();
  const snap = await db.collection('orders').get();
  for (const d of snap.docs) {
    stats.scanned += 1;
    const data = d.data();
    const patch: Record<string, unknown> = {};
    let flagged = false;

    if (!data.buyerUid && !data.ownerId) {
      patch.migrationStatus = 'needs_review';
      patch.migrationReason = 'order_missing_buyerUid_and_ownerId';
      flagged = true;
    } else if (!data.buyerUid && typeof data.ownerId === 'string') {
      patch.buyerUid = data.ownerId;
    }
    if (data.status === 'proposed') {
      patch.status = 'pending_supplier_acceptance';
    }

    if (Object.keys(patch).length > 0) {
      await applyPatch(d.ref, patch, 'normalize order buyerUid & status', stats, flagged);
    } else {
      stats.skipped += 1;
    }
  }
  return stats;
}

async function migrateBatchesAndPassports(): Promise<{ batches: SummaryStats; passports: SummaryStats }> {
  const batches = emptyStats();
  const passports = emptyStats();

  const batchSnap = await db.collection('batches').get();
  for (const d of batchSnap.docs) {
    batches.scanned += 1;
    const data = d.data();
    const publicCode = String(data.publicCode || d.id);
    const patch: Record<string, unknown> = {};
    let flagged = false;

    if (!data.ownerId) {
      patch.migrationStatus = 'needs_review';
      patch.migrationReason = 'batch_missing_ownerId';
      flagged = true;
    }
    if (!data.publicCode) patch.publicCode = publicCode;
    if (Object.keys(patch).length > 0) {
      await applyPatch(d.ref, patch, 'audit batch ownership & publicCode', batches, flagged);
    } else {
      batches.skipped += 1;
    }

    // Preserve legacy QR links by ensuring a sanitized publicPassport exists if missing.
    const passportRef = db.collection('publicPassports').doc(publicCode);
    const passportSnap = await passportRef.get();
    passports.scanned += 1;
    if (!passportSnap.exists) {
      await applyPatch(
        passportRef,
        {
          publicCode,
          batchNumber: String(data.batchNumber || publicCode),
          productName: String(data.productName || 'Legacy Craft Batch'),
          category: String(data.category || 'handicraft'),
          productTypes: Array.isArray(data.productTypes) ? data.productTypes : ['standard'],
          originDistrict: String(data.district || 'Uttar Pradesh'),
          originState: String(data.originState || 'Uttar Pradesh'),
          businessPublicName: String(data.businessPublicName || 'Legacy Sample Workshop'),
          verificationLabels: ['not_verified'],
          verificationScopeNote:
            'Legacy record migrated for QR link continuity; pending independent review.',
          status: 'active',
          isSampleData: Boolean(data.isSampleData ?? true),
          updatedAt: FieldValue.serverTimestamp(),
        },
        'preserve legacy QR passport projection without PII',
        passports,
      );
    } else if (!passportSnap.data()?.status) {
      await applyPatch(passportRef, { status: 'active' }, 'default missing passport status', passports);
    } else {
      passports.skipped += 1;
    }
  }

  return { batches, passports };
}

async function main() {
  console.log(`Starting migration (DRY_RUN=${DRY_RUN}, project=${PROJECT_ID}, db=${DATABASE_ID})`);
  const [businesses, products, orders, bp] = await Promise.all([
    migrateBusinesses(),
    migrateProducts(),
    migrateOrders(),
    migrateBatchesAndPassports(),
  ]);
  console.log('Migration summary:', JSON.stringify({ businesses, products, orders, ...bp }, null, 2));
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
