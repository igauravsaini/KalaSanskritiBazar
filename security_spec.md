# KalaSanskritiBazar — Security & Data Integrity Specification

## Core Security Invariants
1. **Admin Authority**: Admin access is determined strictly by verified identity (`request.auth.token.email_verified == true && request.auth.token.email == 'hurtgamers38@gmail.com'`) OR existence of a console-managed `/admins/{uid}` document. Client-editable fields on `/users/{uid}` (`role`, `capabilities`, etc.) can never grant admin access.
2. **Public vs. Private Business Split**:
   - `/businesses/{businessId}` exposes only storefront fields and is publicly readable only when `profileStatus == 'approved'`.
   - `/businessPrivate/{businessId}` (legal name, phone, email, address, tax reference) is restricted exclusively to the owner UID and admins.
   - Verification flags (`identityVerified`, `businessVerified`, `producerVerified`, `giRecordChecked`, `authorisedUserChecked`) must all initialize to `false` and can only be flipped by admins with an accompanying `/auditLogs` entry.
3. **Product Ownership & Moderation Fix**:
   - Fixed the legacy `products` update gap: sample product updates now check `existing().createdBy == request.auth.uid || isAdmin()`.
   - Live seller products (`isSampleData: false`) can only be created as `draft` or `pending` (never self-published as `active`) and can only be approved by admins.
   - Inventory capacity updates via `awardQuotesAtomic` / `releaseReservationAtomic` are strictly scoped to `reservedQuantity`, `committedQuantity`, `availableToPromise`, `available`, and `capacityUpdatedAt`.
4. **Reverse Marketplace Isolation**:
   - `/rfqInvitations` are readable only by `buyerUid`, `businessOwnerUid`, or admins.
   - `/quotes` are readable only by `buyerUid`, `submittedByUid`, or admins.
   - Atomic awards (`awardQuotesAtomic`) use Firestore transactions with deterministic idempotency keys to prevent overselling and duplicate capacity holds.
5. **Privacy-Safe QR Passports**:
   - `/publicPassports/{publicCode}` uses cryptographically random codes, supports single-document `get` only (`list: if false`), and strictly bans `buyerUid`, `ownerId`, `orderId`, `phone`, `email`, and `address`.
   - `/batches/{batchId}/events` are append-only (`update, delete: if false`).
6. **Immutable Audit Trail**:
   - `/auditLogs` are admin-only and strictly append-only (`update, delete: if false`).
7. **Server API Hardening**:
   - Per-IP rate limiting on `/api/chat`, `/api/search-by-image`, `/api/requirements/parse`, and `/api/passports/code`.
   - Strict Zod input validation and 8–10s `AbortController` timeouts on external AI calls.
   - Optional RS256 Firebase ID token verification via Google SecureToken public x509 certificates (zero IAM required).

## Starter Tier vs. Dedicated IAM Note
Because this app runs on a Google-managed Starter Tier Firebase project (`thermal-granite-cdrm3`) without custom service-account IAM bindings, mutations execute through the client Firebase SDK guarded by hardened `firestore.rules` and atomic transactions rather than `firebase-admin` Firestore calls. When migrated to a self-managed GCP project with billing and `roles/datastore.user`, privileged admin approvals, scheduled reservation expiry sweeps, and server-side award commits can move directly behind `firebase-admin`.

## Negative-Test Attack Matrix Covered by Rules
- Anonymous `list` on `/users`, `/businessPrivate`, `/publicPassports`, `/quotes`, `/rfqInvitations`, `/auditLogs`, `/reports` -> DENIED.
- Self-assigning `isAdmin: true` on `/users/{uid}` -> DENIED by `hasOnly` allowlist.
- Creating a business with `profileStatus: 'approved'` or `businessVerified: true` -> DENIED.
- Creating a live product directly as `listingStatus: 'active'` -> DENIED.
- Editing another seller's product (`ownerUid != request.auth.uid`) -> DENIED.
- Creating a `/publicPassports` document containing `orderId`, `ownerId`, `buyerUid`, `phone`, or `email` -> DENIED by `hasOnly`.
- Mutating or deleting `/auditLogs` or `/batches/{code}/events` -> DENIED.
- Buyer modifying a supplier's quote price (`unitPriceInr`) -> DENIED by `affectedKeys().hasOnly`.
