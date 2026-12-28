# KALASANSKRITIBAZAR — SECURITY, WORKFLOW & DIGITAL PASSPORT FIX PROMPT

**Purpose:** Apply the remaining fixes identified in the review of `KalaSanskritiBazar-main (1).zip`.

**Project identity:** KalasanskritiBazar — a B2B + B2C marketplace for GI-tagged, ODOP and other clearly labelled regional products, connecting consumers, artisans, producers, manufacturers, wholesalers, distributors and retailers.

**Primary instruction:** Work directly in the existing repository. Fix and complete the current implementation. Do not rebuild the application from scratch, replace the design system, remove working features, or silently change the product concept.

---

# 0. ROLE AND EXECUTION REQUIREMENTS

Act as a senior full-stack engineer, Firebase security engineer, application architect and QA engineer.

You must:

1. Inspect the entire existing codebase before editing. Read `package.json`, `firestore.rules`, `storage.rules` if present, `server.ts`, Firebase configuration, service files, page components, tests, GitHub Actions workflows, and the project documentation.
2. Treat the existing implementation as the source of truth. Some features already exist; extend them instead of duplicating them.
3. Use the actual names, types, schemas and functions found in the repository. Do not assume a function or collection exists until you inspect it.
4. Fix security and data-integrity issues before adding cosmetic improvements.
5. Implement working code, rules, tests and documentation. Do not return only a plan, code snippets or pseudocode.
6. Do not use mock data as a replacement for production persistence. Sample data may remain for clearly labelled demo use, but real user-created records must be stored in Firebase and must be isolated from sample records.
7. Never claim that a feature is complete unless its UI, backend/service logic, database rules and relevant tests are implemented.
8. Preserve existing routes, components, styles and user experience unless a change is necessary to fix a defect.
9. Keep API keys and service credentials on the server. Never expose secrets in browser code, committed files or logs.
10. Work in small, reviewable changes. After each phase, run the relevant tests and check for TypeScript/build errors.

Before editing, create a short internal implementation checklist based on the repository. Then begin implementation. Do not stop after producing the checklist.

## Required final response from the coding agent

At the end, provide:
- Files changed and why.
- Security rules changed and the specific risk closed.
- New/updated Firestore collections and fields.
- Tests added and exact commands/results.
- Build/lint/test status.
- Any migration steps required.
- Any feature still not implemented, with an honest explanation.
- Manual QA steps for buyer, seller, admin and public QR visitor.

Do not state that tests passed unless you actually ran them and observed a successful result.

---

# 1. CRITICAL SECURITY FIXES — P0

These fixes are mandatory before considering the marketplace safe for multi-user use.

## 1.1 Enforce ownership for seller product updates

**Review locations:** `firestore.rules`, product update rules, and product service functions. The previous review found that the product update rule preserved `createdBy`/`producerId` but did not reliably prove that the authenticated user owns the product.

Implement the following:

- Every seller-owned product must have an immutable `ownerUid` equal to the Firebase Auth UID of the account that owns it.
- If a product belongs to a business, also store `businessId` and verify that the user is an active, authorised member of that business with the required permission.
- On create, require `request.auth.uid == request.resource.data.ownerUid` or derive `ownerUid` on a trusted server endpoint. Do not let the client create a product for another UID.
- On update, require the existing `resource.data.ownerUid == request.auth.uid`, or valid business membership with product-management permission.
- Prevent clients from changing immutable ownership fields: `ownerUid`, `createdBy`, `businessId`, `createdAt`, verification status, verification evidence, moderation status and audit metadata.
- Validate allowed editable fields and field types. Do not permit an arbitrary map update that can alter protected fields.
- On delete, only the product owner or an authorised business manager/admin may delete or archive the product. Prefer archival over hard deletion when orders or QR records refer to the product.
- Ensure admin permissions come from a trusted custom claim or a server-managed admin allowlist. Never trust `role: "admin"` supplied in a user-editable profile document.

Add Firestore Emulator rules tests proving:
1. Seller A can create and update Seller A's product.
2. Seller B cannot update Seller A's product, including stock, capacity, price or availability.
3. Seller B cannot change `ownerUid` or `businessId` on any product.
4. An unauthorised business member cannot edit business products.
5. An authorised business manager can perform only the permitted actions.
6. An ordinary user cannot grant themselves admin privileges.

## 1.2 Secure production capacity and reservations

**Review locations:** `firestore.rules` capacity and reservation matches, `capacityService.ts`, product service and order service.

The previous review found that capacity records and reservation documents could be changed by users who do not own the relevant producer/product/order.

Implement a trusted reservation workflow:

- A producer may submit a capacity update only for a product/business they own or are authorised to manage.
- Buyers must never directly modify `reservedQty`, `committedQty`, available stock or another producer's capacity counters.
- A buyer may request quantity. A producer or trusted backend workflow confirms the quantity and creates the reservation.
- All capacity-changing operations must validate the product owner, business membership, buyer/order relationship and requested quantity.
- Use Firestore transactions or another atomic server-side mechanism for reservation, confirmation, cancellation and release. Avoid client-side read-modify-write operations that can oversell stock.
- Ensure idempotency: retrying the same request must not reserve the same quantity twice.
- Prevent negative quantities, negative available capacity and reservations exceeding the allowed capacity.
- Prevent the same capacity from being promised to two orders.
- Add reservation expiry. An expired/declined/cancelled reservation must release held capacity exactly once.
- Store `createdAt`, `updatedAt`, `expiresAt`, `status`, `orderId`, `productId`, `businessId`, `producerUid`, `buyerUid`, `quantity` and an idempotency/request key where appropriate.
- Use server timestamps for trusted events. Do not trust client-provided timestamps for audit events.
- If scheduled expiry cannot run in the hackathon environment, implement a safe backend cleanup/expiry check that runs before every reservation-sensitive operation, and document the limitation.

Use a consistent capacity model. Keep distinct fields for:
- `readyStock`: finished units physically available now.
- `monthlyProductionCapacity`: realistic production ability per month/time window.
- `committedQty`: units committed to confirmed orders.
- `reservedQty`: units temporarily held pending confirmation.
- `availableReadyStock`: derived from ready stock less committed/reserved stock.
- `availableProductionCapacity`: derived for the selected production period after committed production allocations.

Do not trust a client-supplied `availableQty` as authoritative. Compute it on the server/transaction or derive it consistently from verified source fields. Display the last capacity update time and mark stale capacity clearly.

Add tests for concurrent reservations, over-reservation, duplicate requests, expiry, cancellation and owner permissions.

## 1.3 Correct the multi-producer acceptance workflow

**Review locations:** `OrdersPage.tsx`, `orderService.ts`, `marketplaceService.ts`, `batchService.ts` and Firestore rules. The previous review found a buyer-side action that could accept all supplier allocations.

Implement explicit role-based state transitions:

- Buyer creates/publishes the RFQ.
- Supplier receives the RFQ and submits a quotation.
- Buyer selects/awards a quote, subject to validation.
- Each selected supplier must independently accept or reject its own allocation.
- Only the supplier/business owner or authorised business manager can accept/reject that supplier's allocation.
- Buyer may view responses and cancel according to the order policy, but cannot impersonate a supplier or mark a supplier's allocation accepted.
- A main order becomes confirmed only when all required supplier allocations have been accepted, or when the buyer explicitly accepts a documented partial-fulfilment plan.
- Record each allocation's supplier, business, quantity, quoted price, agreed price, lead time, status and timestamps.
- Handle partial acceptance, rejection, supplier timeout and reallocation of quantities.
- Never automatically mark every allocation as accepted merely because the buyer clicked a confirmation button.

Use a clearly defined state machine. Suggested states (adapt to existing names rather than breaking the current app):

**RFQ:** `draft → published → receiving_quotes → under_review → awarded → in_fulfilment → completed`, with `cancelled` and `expired` paths.

**Quote:** `submitted → revised (optional) → accepted / rejected / withdrawn / expired`.

**Supplier allocation:** `proposed → accepted / rejected → in_production → ready_for_dispatch → dispatched → delivered`, with `cancelled`, `delayed` and `disputed` where appropriate.

**Main order:** `pending_supplier_acceptance → confirmed → in_production → partially_ready / ready_for_dispatch → dispatched → delivered`, with cancellation/partial fulfilment paths.

Validate transitions on the server/transaction and in Firestore rules where feasible. The UI must not allow invalid transitions by merely hiding a button.

Add tests proving:
1. Buyer cannot accept a supplier allocation.
2. Supplier A cannot accept Supplier B's allocation.
3. A supplier can accept only its own allocation.
4. A buyer can see accepted/rejected statuses.
5. A main order cannot be confirmed before required supplier responses.
6. Partial fulfilment is explicit and quantity-balanced.

## 1.4 Validate quotations before awarding them

**Review locations:** `src/lib/marketplaceService.ts`, quotation forms, order allocation logic and Firestore rules. The previous review found that the award process checked capacity but did not fully validate awarded quantity against quoted quantity.

Before accepting/awarding a quote, validate all of the following:

- Quote exists and belongs to the RFQ being awarded.
- Quote is still active and has not expired, been withdrawn or already awarded.
- Quote's supplier UID and business ID match the supplier being awarded.
- Supplier/business is active and not suspended.
- Quoted product is compatible with the RFQ's product/specification.
- Awarded quantity is greater than zero.
- Awarded quantity does not exceed the supplier's quoted quantity.
- Awarded quantity does not exceed currently available/confirmable capacity.
- Price is numeric, non-negative and uses the expected currency.
- Delivery/lead-time values are valid.
- MOQ and order multiples are respected, if configured.
- The buyer cannot edit the supplier's quotation price or terms while awarding.
- The buyer cannot award the same quote or capacity twice.
- The aggregate supplier allocations do not exceed the RFQ quantity unless the buyer has explicitly approved an alternative quantity.

Perform award and capacity reservation atomically. If one part fails, do not leave a partially awarded order or orphan reservation.

Add tests for: award quantity greater than quote quantity; award quantity greater than capacity; expired quote; wrong RFQ; wrong supplier; duplicate award; invalid price; and correct multi-supplier totals.

## 1.5 Protect public QR passport and private batch records

**Review locations:** `firestore.rules`, `batchService.ts`, `BatchRecordPage.tsx`, `OrdersPage.tsx` and any public passport route.

Separate the internal batch record from the public product passport.

### Private batch record

Contains operational/internal data such as:
- Internal order ID.
- Buyer UID and seller UID.
- Internal allocation IDs.
- Private notes and internal references.
- Payment/settlement references, if later added.
- Internal audit events.

This record must be readable only by the buyer, assigned producer/business members and authorised admins. It must not be publicly readable.

### Public passport projection

Contains only information intended for public viewing:
- Public passport ID / unguessable public code.
- Product name and public product description.
- Product image(s) that are approved for public display.
- District and production location at an appropriate level of precision.
- Public producer/business name and public business profile link.
- Product/batch number.
- Production date or date range, where approved for publication.
- Public production and dispatch milestones.
- GI name and registration reference, if verified.
- Authorised-user name/number, only if verified and lawful to display.
- Verification status and verification date.
- Public references to verification evidence, not private document storage paths.
- A visible disclaimer when information is pending or self-declared.

Do not expose buyer identity, private order numbers, phone numbers, personal emails, private addresses, internal IDs or private documents in the public passport.

### Verification status integrity

- A client must never be able to write `Verified`, `GI Verified`, `Authorised User Verified` or equivalent trusted labels directly.
- Only an authenticated admin/reviewer backend workflow may update trusted verification status.
- Each verification decision must link to a review record: reviewer UID, decision, evidence references, source, timestamp and reason.
- Keep separate statuses for seller identity, producer identity, GI registration information and authorised-user status.
- Do not treat an ODOP designation as GI registration.
- Do not treat a QR code or blockchain record as proof of GI authenticity by itself.
- If no official evidence has been reviewed, show `Pending verification`, `Not verified` or `Seller-provided information` clearly.

### Batch events

- Publicly visible events must be published through a trusted workflow.
- Producers may submit allowed operational events only for their own batch/allocation.
- Buyers must not edit production milestones or producer events.
- Append events rather than overwriting the event history.
- Use server timestamps and record the actor and source.
- Validate event type and allowed state transition.
- Public event projection must remove private data.

Update the QR creation flow so `confirmOrderAndCreateBatch()` receives and validates the actual product ID, product name, product image reference, producer/business ID, producer public profile, batch number, district, GI reference (if any), order allocation and actual supplier. Do not generate generic product names or generic workshop identities when real records exist. Do not label a real producer record `isSampleData: true`.

Add tests for private-vs-public reads, public field allowlisting, fake verification attempts, cross-user event writes, producer ownership and QR-to-product/batch linkage.

## 1.6 Secure notifications and roles

Review notification rules and notification creation functions.

- Users may read only notifications addressed to them or their business role as allowed.
- A user must not create a notification pretending to be another user or admin.
- Trusted system notifications should be created by a backend function/service.
- Validate notification recipient, type, related resource and actor.
- Prevent arbitrary users from spamming other accounts.
- Admin privileges must use trusted claims or a server-managed allowlist.
- User profile documents must not be able to grant roles or permissions by editing their own document.

Add rules tests for impersonation, cross-user notification creation and self-admin escalation.

---

# 2. COMPLETE THE CORE BUSINESS WORKFLOWS — P1

## 2.1 Business profile and membership

Review `BusinessRegisterPage.tsx`, `BusinessProfilePage.tsx`, `businessService.ts`, authentication context and Firestore rules.

Support the business types required by KalasanskritiBazar:
- Individual artisan.
- Producer / manufacturer.
- Wholesaler.
- Distributor.
- Retailer.
- Cooperative / producer group.
- Self-help group (SHG).
- FPO or other producer organisation.

Each business profile must include, where appropriate:
- Business name and public slug/ID.
- Business type.
- Owner UID.
- Active membership list with role and permissions.
- Public description and logo.
- Products/categories served.
- District, state and public location information.
- Public contact method (with privacy controls).
- Production capabilities and MOQ.
- Verification states and review references.
- Created/updated timestamps.
- Active/suspended status.

Create a proper membership model so a business can have an owner and staff/managers without sharing login credentials.

Do not make all business information public. Separate public profile fields from private legal/contact/document fields.

Validate business type and required fields. A user must not create a business membership for another user without an invitation/acceptance flow.

## 2.2 Secure document uploads

The prior review found that business `documentRefs` remained empty.

Implement actual document upload if Firebase Storage is configured:
- Upload business/GI supporting documents to a private Storage path.
- Restrict file types to appropriate PDF/JPEG/PNG formats.
- Enforce a reasonable size limit.
- Use paths scoped to business ID and uploader UID.
- Permit reads only to the uploader, authorised business members and assigned admin reviewers.
- Do not make original legal documents public by default.
- Store metadata and a Storage object reference in Firestore; do not expose raw private storage paths publicly.
- Allow admins to approve/reject a document with reason and timestamp.
- Provide a public reference or redacted downloadable copy only after explicit review/approval.

If Firebase Storage is not configured, do not fake a successful upload. Add a clear setup instruction and a functional pending-upload state.

## 2.3 Reverse marketplace RFQ lifecycle

Complete the flow across buyer, supplier and admin views:

**Buyer:**
1. Create custom/bulk requirement.
2. Add product description, images/specifications, quantity, target budget, preferred district/state, delivery destination and required date.
3. Review AI-extracted fields and correct them.
4. Publish RFQ.
5. See matched suppliers and response status.
6. Receive quotations and compare total price, quantity, lead time, capacity and verification state.
7. Ask a clarification or negotiate.
8. Award one or multiple quotations.
9. Track each supplier allocation and the combined order.

**Supplier:**
1. Receive relevant RFQ in dashboard/in-app notification.
2. View only permitted buyer information.
3. Confirm product/specification fit.
4. Submit quantity, unit price, MOQ, lead time, delivery terms, quote validity and notes.
5. Revise/withdraw quote only while allowed by state.
6. Accept/reject awarded allocation.
7. Update production and dispatch milestones for their allocation.

Do not show an RFQ to every supplier by default if it contains restricted buyer data. Provide matching-based visibility and explicit access rules.

## 2.4 Multi-producer order allocation

Keep the deterministic order-matching engine as the source for allocation calculations. AI may parse the buyer's natural-language request and suggest candidates, but final allocations must be validated deterministically.

Implement:
- Product/specification compatibility.
- Supplier/business status.
- Verification state as a filter/indicator, not an unsupported authenticity claim.
- District/location preference.
- MOQ and quote quantity.
- Ready stock and production capacity.
- Production lead time.
- Unit price and total price.
- Shipping/handling estimates when available.
- Supplier's explicit consent to the allocation.

The engine must return:
- Selected supplier/business.
- Allocated quantity.
- Unit price and total.
- Expected lead time.
- Capacity before and after reservation.
- Any unfulfilled quantity.
- Reasons for ranking or exclusion.

Do not imply that an AI recommendation is a confirmed supplier commitment. Supplier acceptance is required.

## 2.5 Capacity and stock user experience

In the seller dashboard, separate:
- Ready stock.
- Monthly production capacity.
- Production capacity already committed.
- Reserved capacity pending confirmation.
- Available ready stock.
- Available production capacity for a selected date range.
- MOQ and production lead time.
- Capacity last updated at.

Warn the seller when the declared capacity is stale. Buyers should see a clear label such as `Updated 2 days ago` rather than an unqualified `Live` label.

If real-time listeners are introduced, manage subscription cleanup and error states. Do not create duplicate listeners on route changes.

---

# 3. COMPLETE THE GI DIGITAL PRODUCT PASSPORT — P1

## 3.1 Data model

Implement a durable data model linking:

`Business → Producer/User → Product → Product Batch → Passport → Verification Reviews → Batch Events`

Each record must have stable IDs and references. Do not copy inconsistent free-text producer names across records when a business ID is available.

Product data should include:
- Product ID and owner/business ID.
- Product name, category and description.
- Images and public listing status.
- District/state/origin claim.
- Product type: GI-tagged, ODOP, regional heritage or other.
- GI name and registration reference, if applicable.
- Registered proprietor/authorised-user references, if applicable and verified.
- Verification state and evidence review reference.

Batch data should include:
- Batch ID and public passport code.
- Product ID and business ID.
- Producer/allocation references.
- Batch quantity and unit.
- Batch creation/production date.
- Production, quality-check, packaging and dispatch events.
- Current status.
- Public/private field separation.

## 3.2 Passport page

Create a public, mobile-friendly QR destination that shows:
- Product name, image and description.
- District/state/production origin.
- Producer/business public profile.
- Batch identifier.
- GI and authorised-user information with accurate status labels.
- Approved verification evidence references.
- Production and dispatch milestones.
- Last updated timestamp.
- A way to report suspicious information.

The page must handle:
- Valid passport.
- Invalid/unknown QR code.
- Revoked passport.
- Pending verification.
- Verified GI-related information.
- Partially verified information.
- Legacy/demo sample batch.

For each state, the wording must be honest. A QR code must not imply official government endorsement.

## 3.3 Admin verification workflow

Admin/reviewer must be able to:
- Open submitted document references securely.
- See exactly what claim is being reviewed.
- Record source and evidence.
- Approve, reject or request more information.
- Set separate verification statuses.
- Record reviewer, timestamp and reason.
- Maintain a review history; do not silently overwrite prior decisions.

Only this trusted workflow can publish verified statuses to the public passport projection.

---

# 4. DATA MODEL AND MIGRATION REQUIREMENTS

Inspect `docs/data-model.md`, the existing collection names and service types before changing schemas. Update the existing model instead of introducing duplicate collections with the same purpose.

Ensure the data model covers at least these entities (use existing collection names where appropriate):

- `users` — minimal profile and safe role metadata.
- `businesses` — public profile and private business metadata separated.
- `businessMemberships` — user/business relationship and permissions.
- `products` — seller-owned catalogue records.
- `rfqs` or existing equivalent — buyer requirements.
- `quotes` — supplier quotations.
- `orders` — buyer-level procurement order.
- `orderAllocations` — supplier-specific fulfilment assignments.
- `capacityReservations` — atomic reservations.
- `capacityLedger` or equivalent audit records — trusted capacity changes.
- `batches` — private production/order batch records.
- `publicPassports` or equivalent — public projection only.
- `batchEvents` — append-only operational milestones.
- `verificationReviews` — evidence-based review history.
- `notifications` — recipient-scoped messages.

For each collection, define:
- Ownership fields.
- Required fields and types.
- Allowed status values.
- Immutable fields.
- Read/write roles.
- Public vs private fields.
- Created/updated timestamps.

Add required Firestore indexes and update documentation.

## Migration rules

- Do not delete existing user, product, order or batch data.
- Create a migration/backfill script for legacy records that lack `ownerUid`, `businessId`, `productId` or producer references.
- Mark records whose ownership cannot be established as `needs_review`; do not guess the owner.
- Preserve old QR links where feasible. If a legacy QR points to a legacy record, show a legacy/demo notice and do not grant it new verification status.
- Keep sample records clearly marked and visually distinguish them from real users' records.
- Make migrations idempotent and log records skipped or needing manual review.
- Provide a backup/export recommendation before production migration.

---

# 5. FIRESTORE AND STORAGE RULES TESTING — MANDATORY

Do not rely only on TypeScript unit tests. Add Firebase Emulator tests for security rules.

Cover at minimum:

### Product and business access
- Owner can create/read/update own product.
- Non-owner cannot edit another seller's product.
- Business member with product permission can edit only that business's products.
- Member without permission cannot edit products.
- Public can read only published public product fields.
- Public cannot read private business documents or internal contact fields.
- A user cannot add themselves to a business or grant themselves a manager role.

### Capacity and reservations
- Only owner/authorised business workflow can update capacity.
- Buyer cannot edit producer inventory counters.
- Reservation cannot exceed capacity.
- Same request cannot reserve twice.
- Expired reservation releases capacity once.
- Cross-business reservation access is denied.

### RFQ and quotes
- Buyer owns and controls own RFQ.
- Supplier can quote only an RFQ they are allowed to access.
- Supplier cannot edit another supplier's quote.
- Buyer cannot alter supplier quote values.
- Quote award validates quantity and price.
- Supplier allocation acceptance is supplier-owned.
- Buyer cannot accept on behalf of supplier.

### Passport and verification
- Public reads only the public passport projection.
- Public cannot read private batch/order documents.
- Ordinary users cannot write verified statuses.
- Seller cannot verify their own GI claim.
- Non-assigned producer cannot append batch events.
- A user cannot alter or delete historical verification/event records.

### Notifications and admin
- User cannot create notifications for arbitrary users as another actor.
- User cannot self-assign admin.
- Admin review actions require trusted admin identity.

Use the Firebase Emulator Suite where supported. Tests must fail when a rule is weakened. Do not write tests that merely mirror the rule's current incorrect behaviour.

---

# 6. FRONTEND AND UX FIXES

Preserve the existing visual identity and navigation. Improve only what is needed for correctness and usability.

## Buyer experience
- Clearly distinguish `Shop Products` from `Post a Requirement`.
- RFQ form should support text, image, quantity, budget, location, delivery date and custom specifications.
- Show AI-extracted fields for confirmation before publishing.
- Show matched suppliers with transparent reasons for matching.
- Show quote comparison in a table/card layout.
- Show supplier acceptance status for each allocation.
- Show overall order progress and any shortfall.

## Seller/business experience
- Business registration and profile should be separate from a simple artisan nickname.
- Show business verification status and document review status.
- Provide product listing with district, product type (GI/ODOP/regional), evidence references and stock/capacity fields.
- Provide RFQ inbox with filters and clear deadlines.
- Provide quote submission, revision and withdrawal only in allowed states.
- Provide allocation acceptance/rejection.
- Provide capacity ledger/status and last-updated date.
- Provide batch creation only from valid product/order allocation records.

## Admin experience
- Separate admin route and role protection.
- Business verification queue.
- GI evidence review queue.
- Product moderation queue.
- RFQ/order monitoring.
- Batch/passport issue reporting.
- Audit log.
- Clear actions with confirmation dialogs.

## Accessibility and rural usability
- Continue Hindi/English support.
- Use simple labels, large touch targets and clear status explanations.
- Keep key flows mobile-first.
- Provide loading, empty, success and error states.
- Do not rely on colour alone for verification states.
- Ensure forms show field-level validation and understandable error messages.

---

# 7. AI MATCHING: SAFE AND DETERMINISTIC DESIGN

Keep AI as an assistant, not the authority for inventory, pricing, verification or supplier commitments.

Recommended flow:

1. AI parses buyer text/image/voice into structured requirement fields.
2. Show the parsed fields to the buyer for correction.
3. Deterministic service queries eligible products/businesses.
4. Apply hard filters: product compatibility, supplier status, access, capacity, MOQ, required deadline and availability.
5. Rank remaining candidates using documented scoring weights.
6. Explain why each producer matched.
7. Request current confirmation from producers before any commitment.
8. Recalculate and reserve capacity atomically after quote acceptance.

AI must not:
- Invent a producer or supplier.
- Invent stock or capacity.
- Mark GI verification as complete.
- Guarantee delivery dates without supplier confirmation.
- Change quoted price or agreed quantity.
- Claim a product is authentic based only on an image or QR code.

If AI provider configuration is missing or fails, provide a graceful manual requirement form and deterministic matching fallback. Do not block essential marketplace workflows because an AI API is unavailable.

---

# 8. NOTIFICATIONS, ORDER HISTORY AND AUDITABILITY

Implement notifications for:
- New relevant RFQ.
- Quote received.
- Quote revised/withdrawn.
- Quote awarded.
- Allocation accepted/rejected.
- Capacity reservation expiring.
- Production started.
- Batch ready.
- Dispatched.
- Delivered.
- Verification requested/approved/rejected.

Each notification must link to a resource the recipient is permitted to access.

Maintain audit history for:
- Product listing changes.
- Capacity changes.
- Reservations.
- Quote changes.
- Awards and supplier acceptance.
- Admin verification decisions.
- Batch events.

Do not store sensitive data in push notification payloads or public audit views.

---

# 9. CI, DEPENDENCIES AND BUILD RELIABILITY

Inspect `package.json`, `bun.lock` and `.github/workflows`.

The previous review found a package-manager mismatch: a Bun lockfile existed while the CI workflow used npm installation.

Choose one supported package manager and make local development and CI consistent.

Options:
- If using npm, commit a valid `package-lock.json` and use `npm ci` in CI.
- If using Bun, pin the Bun version and use `bun install --frozen-lockfile` in CI.

Do not keep conflicting lockfiles unless the repository intentionally documents and tests both package managers.

CI should run:
1. Dependency installation using the chosen lockfile.
2. TypeScript/type check.
3. Lint.
4. Unit tests.
5. Firebase Emulator security-rule tests.
6. Production build.

Do not make CI green by disabling checks, skipping tests, adding broad `any` casts, or suppressing errors without justification.

Run the actual commands and report their outputs accurately.

---

# 10. REQUIRED ACCEPTANCE TESTS / DEFINITION OF DONE

The implementation is complete only when all critical flows pass.

## Scenario A — Business onboarding

1. New user registers as a business.
2. User chooses artisan/manufacturer/wholesaler/distributor/retailer/cooperative as applicable.
3. Business profile is persisted in Firestore.
4. Owner UID and membership are correctly assigned.
5. User uploads private supporting documents.
6. Admin can review them.
7. Public profile shows only approved public information.
8. Another user cannot edit or impersonate this business.

## Scenario B — Real product listing

1. Business owner adds a product.
2. Product is stored in Firestore with correct owner/business IDs.
3. Product appears publicly only after the required moderation/publication state.
4. Another buyer can search and view the product.
5. Another seller cannot change its details or capacity.
6. GI/ODOP/regional product classification is accurate and separately labelled.

## Scenario C — Reverse marketplace and quotations

1. Buyer creates and publishes an RFQ.
2. Matching suppliers can see it according to rules.
3. Supplier submits a quote with quantity, price, MOQ and lead time.
4. Buyer compares quotes.
5. Buyer awards a valid quote.
6. Invalid quantity, expired quote or wrong supplier is rejected.
7. Supplier receives the allocation and independently accepts/rejects it.
8. Buyer cannot accept on the supplier's behalf.

## Scenario D — Multi-producer bulk order

1. Buyer requests 1,000 units.
2. Matching identifies multiple real producer records.
3. Allocations add up to no more than the requested quantity.
4. Each allocation is within that supplier's quote and confirmed capacity.
5. Each supplier accepts its own allocation.
6. Capacity is reserved atomically and cannot be double-booked.
7. Rejected/expired allocations release capacity and show any remaining shortfall.
8. Main order status reflects supplier responses accurately.

## Scenario E — Digital GI Product Passport

1. A valid order allocation/product batch is created.
2. Passport is linked to real product, business and producer IDs.
3. QR opens the public passport page.
4. Public page shows product, district, public producer details and accurate verification state.
5. Public page does not expose buyer UID, private order ID, phone/email or private documents.
6. Only admin/reviewer can approve GI-related verification statuses.
7. Producer can submit allowed production/dispatch events only for their own allocation.
8. Historical events remain auditable.
9. Unknown, revoked, pending and sample QR states display correctly.

## Scenario F — Reliability and security

1. User cannot escalate their role to admin.
2. User cannot edit another business's product/capacity/order.
3. User cannot impersonate supplier acceptance or notification actor.
4. Concurrent reservation attempts cannot oversell capacity.
5. AI unavailable does not break manual RFQ or matching fallback.
6. Application builds successfully.
7. Unit and emulator rules tests pass.

---

# 11. IMPLEMENTATION ORDER — DO NOT SKIP

Apply changes in this order:

**Phase 1 — Security and ownership**
- Firestore rules and role model.
- Product/business ownership.
- Capacity and reservation permissions.
- Private batch/public passport separation.
- Notification permissions.

**Phase 2 — Correct business workflows**
- Supplier-owned allocation acceptance.
- Quote validation.
- Atomic quote award and reservation.
- Reservation expiry/release.
- Multi-producer state machine.

**Phase 3 — Real GI Digital Passport**
- Product/batch/business linkage.
- Public projection.
- Private record protections.
- Admin evidence review.
- Append-only production/dispatch history.

**Phase 4 — Complete business experience**
- Business document uploads.
- Membership/permissions.
- RFQ inbox and quote comparison.
- Capacity dashboard and freshness indicators.

**Phase 5 — Testing and delivery**
- Emulator security tests.
- Integration tests.
- CI package-manager alignment.
- Build, lint and tests.
- Update documentation and migration guide.

Do not spend time redesigning the homepage before the critical security and workflow defects are closed.

---

# 12. IMPORTANT CONSTRAINTS

- Do not rebuild the app from scratch.
- Do not remove existing homepage, product discovery, search, voice search, Hindi/English support, producer studio, deterministic `orderMatcher.ts`, AI integrations or current routes unless required for a specific fix.
- Do not replace deterministic capacity/order calculations with AI-generated answers.
- Do not claim GI authenticity, official government verification or authorised-user status without evidence and approved review.
- Do not make private batch/order data public to simplify QR display.
- Do not hardcode real seller profiles, inventory or verification as production data.
- Do not expose private documents through public URLs.
- Do not allow client-side role, verification, ownership or capacity escalation.
- Do not silently overwrite existing records or break old QR links.
- Do not mark a task complete merely because a button or page exists. Verify end-to-end persistence and permissions.
- Keep the interface simple for rural producers and first-time users.
- Prefer clear errors and safe fallbacks over fake success states.

# 13. START NOW

Inspect the current repository, map the existing implementations to the requirements above, and implement every P0 and P1 fix. Then complete the remaining tests, CI alignment and documentation.

If a required Firebase service, credential or deployment setting is unavailable, implement the code and configuration structure that can be completed locally, add a precise setup note, and clearly identify the external step that remains. Do not pretend that an external integration has been tested.

**Final product goal:** KalasanskritiBazar must operate as a secure, GI/ODOP-focused B2B + B2C marketplace where real businesses can list products, buyers can publish custom/bulk requirements, producers can independently quote and accept allocations, capacity cannot be double-booked, and QR product passports display only accurate, evidence-backed public information.

**Begin implementation now. Do not stop after analysis or planning.**
