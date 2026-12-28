# KalaSanskritiBazar — Implementation Plan

## Baseline Audit (Phase 0)
- **Framework**: React 19 + TypeScript + Vite 8 + Express (`server.ts`, Node 22 native execution) + Firebase Auth & Firestore (`thermal-granite-cdrm3`, DB `ai-studio-94b3e51f-063b-4014-a26b-a8176410ec74`).
- **Baseline checks**: `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`), and `npm test` (`vitest run`, 6/6) all pass.
- **Key gaps addressed**:
  1. `UserRole` was limited to `'buyer' | 'artisan'`; expanded to flexible multi-capability account model without self-assignable admin rights.
  2. Custom producer listings and capacity overrides lived in `localStorage` (`ksb_producer_custom_listings_v1`, `ksb_producer_capacity_overrides_v1`); replaced with Firestore-backed `products` and `businesses` plus an explicit signed-in import flow for legacy local drafts.
  3. Existing `firestore.rules` restricted products to `isSampleData == true` and missed an explicit ownership check on product updates (`existing().createdBy == request.auth.uid`); redesigned for real multi-user ownership, business membership, PII isolation (`businesses` vs `businessPrivate`, `batches` vs `publicPassports`), and verified admin checks.
  4. Reverse marketplace upgraded from buyer-only order proposal to full two-sided RFQ invitations, quotations, revision/comparison, atomic multi-producer award, supplier accept/decline, and in-app notifications.
  5. Capacity upgraded to structured stock/production planning (`readyStock`, `monthlyProductionCapacity`, `committedQuantity`, `reservedQuantity`, server-derived `availableToPromise`, freshness checks, and atomic transaction reservations/releases).
  6. QR batch records upgraded to privacy-safe Digital Product Passports (`/p/:publicCode`) reading a sanitized `publicPassports` projection with append-only `batchEvents`, distinct verification labels, and issue reporting.
  7. Admin/verifier console added at `/admin` for business verification, GI claim review, product moderation, reports, and audit logs.

## Server Authority & Firebase Admin SDK Note
This environment runs on a Google-hosted Firebase project without confirmed user-owned IAM / service account credentials for server-side Firestore writes. Per platform security guidelines:
- Server-side `server.ts` handles AI parsing, deterministic matching, cryptographically random passport code generation, rate limiting, strict Zod validation, and RS256 Firebase ID token verification via Google public JWKS (requires no IAM).
- Shared data writes, multi-document atomic reservations, ownership checks, and admin review actions execute through the client Firebase SDK protected by strict, audited `firestore.rules`.
- No private keys or service-account JSON files are committed or required. If you later upgrade the Firebase project with Cloud Billing and own IAM, server endpoints can be upgraded to Firebase Admin SDK Firestore transactions using Application Default Credentials (see `docs/data-model.md`).
