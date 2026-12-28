# KALASANSKRITIBAZAR — COMPLETE IMPLEMENTATION & REFACTOR PROMPT

> **Purpose:** Use this prompt with a coding agent (Claude Code, Gemini, Cursor, Antigravity, Copilot Agent, or another repository-aware coding agent) to update the existing KalaSanskritiBazar project. The agent must work inside the existing repository, inspect the code first, implement the changes, run checks, and report what is genuinely complete.
>
> **Project identity:** KalaSanskritiBazar  
> **Product:** GI & ODOP-focused B2B + B2C marketplace and producer network  
> **Tagline:** Bringing India's Heritage, Producers and Buyers Together.  
> **Initial geographic focus:** Uttar Pradesh, India, with an architecture that can expand to other Indian states.

---

# MASTER INSTRUCTION TO THE CODING AGENT

You are a senior full-stack engineer, Firebase architect, product designer, security engineer and QA lead. You have been given the existing KalaSanskritiBazar source repository. Your task is to **upgrade the existing application into a functional, secure, multi-user marketplace**, not to create a new unrelated project and not to replace the existing application with a static mockup.

You must inspect the existing code before modifying it. Reuse, improve and preserve working functionality wherever practical. Do not delete functioning features simply because a rewrite is easier. Do not stop after writing a plan: implement the changes in the repository, run the available checks and tests, fix the failures introduced by your work, and provide a concise implementation report.

## Non-negotiable working rules

1. **Preserve the existing product identity and working design.** Keep the KalaSanskritiBazar name, Indian craft/heritage visual language, responsive layout, current homepage direction, product catalogue, district discovery, Hindi/English support, product detail pages, comparison/saved-product features, Sahayak assistant, image search, and the existing deterministic bulk-order matching engine unless a specific defect requires a change.
2. **Do not rebuild the application from zero.** Extend the current React + TypeScript + Vite + Express + Firebase architecture. Refactor only where required to create a clean, secure and maintainable implementation.
3. **Do not make fake functionality look real.** No button may silently do nothing. Do not display success until the server/database operation succeeds. If a feature is in demo mode, label it clearly as demo/sample data. Do not fabricate buyers, sellers, quotations, verification, inventory, payments, deliveries or government approval.
4. **No localStorage as the source of truth for shared marketplace data.** Product listings, business profiles, inventory, production capacity, requirements, quotes, orders, allocations, QR passport records, verification applications and notifications must be stored in Firebase/Firestore or a properly secured server-side data layer. localStorage may be used for preferences, language, cart draft, recently viewed products or an explicitly labelled offline draft queue; it must not make a local listing appear as a real public product.
5. **Use server-side authority for sensitive operations.** Use Firebase Admin SDK in the Express server (or secure Cloud Functions if the project already has a supported deployment path) for admin actions, role-sensitive operations, capacity reservation, quote awards, order transitions, QR record publishing, verification decisions and other operations that must not be trusted to the browser. Never put service-account credentials or private API keys in the frontend.
6. **Enforce ownership in Firestore rules and server endpoints.** A logged-in user is not automatically allowed to edit every record. Check the authenticated UID against the document's owner UID/business membership. A seller cannot edit another seller's listing, capacity or quote. A buyer cannot impersonate a producer. An administrator must be granted through trusted server-side claims or an equivalent protected allowlist, never by a user-editable profile field.
7. **Keep sample data separate from live data.** Preserve the current sample catalogue for demonstration, but clearly mark records as sample data. Live seller-created records must be separate, owner-bound, moderated where required, and queryable by the marketplace. Never require real seller records to have `isSampleData: true`.
8. **Do not claim GI authenticity merely because a QR code exists.** GI registration, registered proprietor, authorised user, seller identity, producer identity and marketplace review are different concepts. Show each status separately and only mark it verified after reviewing reliable supporting records. A QR code is a pointer to a record, not proof on its own.
9. **Do not fabricate official data.** Do not claim that all ODOP products are GI products or that all artisans are authorised GI users. Keep separate labels for GI-tagged, ODOP and other regional products. Keep data source, review status and last-updated date where available.
10. **Build for real users and weak connectivity.** The experience must be mobile-first, simple for rural artisans and first-time smartphone users, work on slow connections, use clear labels and large touch targets, and support Hindi and English for the key journeys.
11. **Validate all inputs on both client and server.** Use Zod or the existing validation approach for request payloads. Enforce quantity, price, date, status, file type/size, text length and ownership constraints. Never rely only on client-side validation.
12. **Do not remove existing security protections without replacing them.** Update `firestore.rules`, `security_spec.md`, tests and deployment instructions together. Do not introduce broad `allow read, write: if true` rules.
13. **Maintain compatibility with the existing deployment.** Inspect `package.json`, `server.ts`, `vite.config.ts`, `.env.example` and CI workflow before changing scripts, environment variables or build configuration.
14. **Do not expose private personal data on public pages.** Public business profiles and QR passports must use an explicitly selected public view model. Never expose buyer UID, private phone/email, private address, internal order IDs, private documents or internal notes via public QR lookup.
15. **Work incrementally.** After each phase, run TypeScript checks, build and tests. Fix failures before moving to the next phase. Add tests for the new security and workflow behaviour.

---

# PART 1 — CURRENT REPOSITORY: WHAT MUST BE PRESERVED AND FIXED

The current repository is a React 19 + TypeScript + Vite frontend, Express server, Firebase Authentication and Cloud Firestore project. Important existing files include:

- `src/App.tsx`
- `src/components/AppShell.tsx`
- `src/components/BrandLogo.tsx`
- `src/components/HeroCarousel.tsx`
- `src/components/ProductCard.tsx`
- `src/components/SahayakChat.tsx`
- `src/context/AuthContext.tsx`
- `src/context/CatalogContext.tsx`
- `src/context/LanguageContext.tsx`
- `src/data/seedData.ts`
- `src/data/upGiDirectory.ts`
- `src/lib/catalogService.ts`
- `src/lib/orderMatcher.ts`
- `src/lib/orderService.ts`
- `src/lib/batchService.ts`
- `src/lib/userService.ts`
- `src/lib/firebase.ts`
- `src/lib/router.tsx`
- `src/pages/AuthPage.tsx`
- `src/pages/BatchRecordPage.tsx`
- `src/pages/HomePage.tsx`
- `src/pages/OrderPage.tsx`
- `src/pages/OrdersPage.tsx`
- `src/pages/ProducerPage.tsx`
- `src/pages/ProductDetailPage.tsx`
- `src/pages/ProductsPage.tsx`
- `server.ts`
- `firestore.rules`
- `security_spec.md`
- `src/lib/__tests__/orderMatcher.test.ts`

## Existing defects and gaps to address explicitly

### A. Account and role model is too limited

The existing `src/types/catalog.ts` defines `UserRole` as only `'buyer' | 'artisan'`. `AuthPage.tsx` presents only buyer and artisan role choices. `userService.ts` normalises all non-artisan users to buyer. This is insufficient for a marketplace that supports manufacturers, wholesalers, distributors, retailers, cooperatives, producer groups and customers.

**Required correction:** Introduce a flexible, permission-safe role/account model. A person can be a buyer and also own or manage a business. Do not force one mutually exclusive role for all account activity. Never allow a user to grant themselves administrator privileges by changing their profile.

### B. Seller product listing and custom capacity are local-only

`src/context/CatalogContext.tsx` currently persists producer custom listings and capacity overrides through `localStorage` keys such as `ksb_producer_custom_listings_v1` and `ksb_producer_capacity_overrides_v1`. `ProducerPage.tsx` creates local listings and uses fallback/sample producer identifiers in its current flow. `catalogService.ts` primarily queries records where `isSampleData == true`.

**Required correction:** Real seller listings, producer profiles, inventory and capacity must persist in Firestore and be visible to other authorised users after refresh and from another device. Local draft mode may remain only if it is clearly shown as unpublished/offline and synced after sign-in/connectivity returns.

### C. Seller/business profiles are incomplete

Current producer information is a simplified catalogue producer model, not a full business profile with legal/trading identity, account ownership, business type, public profile, contact permissions, verification documents, production capabilities and member roles.

**Required correction:** Create a proper business profile and business onboarding flow, as described in Part 2.

### D. Existing bulk matcher is valuable but limited

`src/lib/orderMatcher.ts` contains a deterministic bulk order matcher. It considers category, available quantity, lead days, preferred district, product query and price/rating sorting, and can split requirements across catalogue entries. Preserve this core logic and extend it to real business inventory/capacity. It currently has hard-coded core categories/districts and Firestore persistence constraints. Do not let those demo constraints prevent real seller records from being matched.

`server.ts` also contains predefined producer/catalogue data used in assistant matching. Replace the hard-coded matching source for production requests with live, validated supplier data. Keep a deterministic sample dataset only for demo/testing and never represent it as live availability.

### E. Reverse marketplace is only a partial buyer-side proposal flow

The current order process creates a buyer requirement/order proposal and allocations. It does not yet provide a full supplier RFQ inbox, independent supplier quotations, quotation revisions, buyer comparison, negotiation and award workflow. Current allocation/order ownership is buyer-centric.

**Required correction:** Implement the two-sided RFQ and quotation workflow. Producers must receive and respond to requirements as the business that owns the producer profile. Buyers must compare submitted quotes and award one or multiple suppliers. Use secure server-side transitions.

### F. Capacity is currently closer to ready-stock override than live production planning

Current producer capacity entry primarily adjusts a product's `available` quantity. The product model has `available` and `capacityUpdatedAt`, but does not fully represent ready stock, monthly production, committed quantity, planned capacity, MOQ, maximum quantity, production time, future availability and active reservations.

**Required correction:** Add a capacity model with server-calculated available-to-promise quantities and transaction-based reservations. Prevent overselling and prevent the same units from being promised to two buyers.

### G. QR batch record is not yet the full Digital Product Passport

Current `src/lib/batchService.ts` and `src/pages/BatchRecordPage.tsx` create a batch code and public page. The current batch record is limited mainly to code, order reference, category, district, status, date and owner reference. The displayed verification status is fixed to `Not Yet Verified`. The public record must not reveal buyer ownership identifiers or private order metadata.

**Required correction:** Build a public-safe batch/product passport with product snapshot, producer public details, location, GI/ODOP classification, evidence references, batch number and append-only production/dispatch events. Only show verification statuses supported by actual review records.

### H. Firestore rules need a security redesign for real multi-user operations

The current rules validate sample records and restrict many producer/product fields to `isSampleData == true`. They do not yet represent real business ownership and seller roles. A particularly important issue is that the current product update rule checks that `createdBy` remains unchanged but does not explicitly verify that `existing().createdBy == request.auth.uid` before allowing an update. Do not leave this ownership gap in place.

Current orders/allocations are primarily buyer-owned. Rules must support legitimate producer quote/accept/decline operations without allowing a buyer to impersonate a producer or edit unrelated supplier data.

**Required correction:** Redesign Firestore rules and, for sensitive workflows, use server-side Admin SDK actions. Write emulator/security tests for cross-user attacks and invalid state transitions.

### I. Admin and verification console is missing or incomplete

There is no complete admin route/workflow in the current page map.

**Required correction:** Add a protected admin dashboard with trusted role enforcement, business review, GI document review, listing moderation, reported records and audit trail.

### J. Current automated test coverage is too narrow

The current repository has `src/lib/__tests__/orderMatcher.test.ts` with six order-matcher unit tests. CI runs TypeScript, Vite build and Vitest. Extend coverage to services, authentication/business ownership, quotes, capacity reservations, batch passports and Firestore rules. Do not rely on a single matching test file for marketplace confidence.

---

# PART 2 — PRODUCT SCOPE AND USER EXPERIENCES

Build KalaSanskritiBazar as a specialised GI/ODOP and regional-products marketplace with two connected modes:

1. **B2C marketplace:** Consumers discover and purchase individual products.
2. **B2B procurement network:** Retailers, wholesalers, hotels, businesses, institutions, exporters and other buyers post requirements, discover producers/distributors, request quotations and place bulk/custom orders.

The platform is not an official government portal unless formal authorisation is separately obtained. Use language such as “built to support the GI and ODOP ecosystem” rather than implying government endorsement.

## User types

Support the following account capabilities:

- Consumer / individual buyer
- Artisan / individual producer
- Manufacturer
- Wholesaler
- Distributor
- Retailer / reseller
- Cooperative / Self-Help Group / Producer Group
- Institutional / corporate buyer
- Export-oriented buyer or seller (optional for MVP)
- Platform administrator / verifier (trusted role only)

A user may have more than one buyer/seller capability. Business type is not the same as platform admin permission.

## Required user flows

### Consumer flow

1. Open homepage without being forced to sign in.
2. Search products by text, category, district, state or Hindi/English voice.
3. Explore product details, product origin and producer story.
4. Check the product's GI/ODOP/regional classification and truthful verification status.
5. Add to cart or create a custom enquiry.
6. Checkout using an explicitly configured payment integration or clearly labelled demo checkout.
7. Track order status and delivery events.
8. View the digital product passport by QR or public URL.
9. Review the delivered product.

### Business buyer / procurement flow

1. Register or sign in.
2. Complete buyer/business profile.
3. Choose “Post a Requirement”.
4. Enter product, specifications, quantity, budget, preferred origin/district, delivery location and required date.
5. Optionally upload reference images/documents.
6. AI parses the description into structured fields; user confirms/corrects the extracted data.
7. Matching engine searches live approved products, businesses and verified capacity records.
8. Buyer sees suggested suppliers with match reasons, location, availability freshness, MOQ, price range, production lead time and verification status.
9. Buyer sends RFQ to selected suppliers or publishes a controlled requirement to eligible suppliers.
10. Suppliers submit quotations.
11. Buyer compares, asks questions, negotiates and awards one or multiple supplier quotes.
12. Order is created with confirmed allocation and payment/fulfilment terms.
13. Buyer tracks the order and batch passports.

### Producer / seller flow

1. Register as a person and create a business profile.
2. Select business type (artisan, manufacturer, wholesaler, distributor, retailer, cooperative, producer group etc.).
3. Submit the details needed for the selected profile type.
4. Complete identity/business verification steps with a clear pending/approved/rejected state.
5. Create storefront and product listings.
6. Select product classification: GI-tagged, ODOP, regional/traditional, or standard product.
7. If claiming GI status, submit GI name, registration reference, registered proprietor/authorised-user details and evidence. This claim remains pending until reviewed.
8. Add prices, MOQ, inventory, capacity, production lead times and service areas.
9. Receive buyer RFQs and respond with quotations.
10. Accept/decline awarded allocations.
11. Update production events, packaging and dispatch.
12. Generate batch passport QR after valid order/batch creation.
13. Monitor enquiries, quotations, order performance and stock/capacity.

### Distributor flow

A distributor business profile must be able to describe:
- Products/brands/categories distributed
- Districts/states served
- Wholesale/retail coverage
- Minimum order value or quantity
- Warehousing/stock availability
- Delivery regions and expected lead times
- Brands or producers represented (only where authorised)
- Contact/enquiry preferences

The matching system must distinguish a manufacturer/producer from a reseller/distributor. A distributor must not automatically be represented as the product's original producer.

### Admin/verifier flow

A trusted administrator can:
- Review business identity submissions.
- Review seller and producer profile details.
- Review product listings and moderate inappropriate/fraudulent items.
- Review GI evidence and authorised-user evidence.
- Approve, reject or request more information.
- Record the evidence source, reviewer, timestamp and reason.
- Manage GI/ODOP/regional product classifications.
- Review user reports and suspected misrepresentation.
- Monitor RFQs, quotations and orders for abuse/fraud.
- View platform analytics.
- Review audit logs.

Admin permissions must be enforced on the server and Firestore rules. Never trust a role value supplied by the browser.

---

# PART 3 — REQUIRED FEATURE MODULES

## Module 1: Business Registration and Verified Business Profiles

Create a guided multi-step onboarding experience that works well on mobile.

### Required fields

Common fields:
- Business/trading name
- Business type
- Owner/authorised representative name
- Business description
- Primary product categories
- State, district, city/block/village and business location
- Public storefront slug or business ID
- Logo and business images
- Preferred language
- Business contact method and privacy choice
- Years of operation (optional)
- Business size/type (optional)

Conditional fields:
- Manufacturer: production location, product lines, capacity and machinery/process description (optional)
- Artisan: craft specialisation, individual/group status and craft story
- Wholesaler: wholesale categories, MOQ and service regions
- Distributor: product lines, brands represented, stock/warehouse and distribution regions
- Cooperative/SHG/FPO: group name, member count and representative details
- Retailer: store type, service area and procurement interests

### Verification states

Use a clear state machine:
- `draft`
- `submitted`
- `under_review`
- `needs_more_information`
- `approved`
- `rejected`
- `suspended`

Show what was checked, when and by whom. Do not show “Verified” for an unreviewed profile.

Create a public business profile page containing only approved public fields. Store private contact details and submitted documents separately with restricted access.

## Module 2: Product Listing and Catalogue Management

Replace local-only product listing as the source of truth with Firestore-backed creation/editing.

### Product fields

- Product ID
- Owner UID and business ID
- Product name (English and Hindi where supplied)
- Description/story (English and Hindi)
- Category/subcategory
- Product images and optional video
- Product type/classification: GI / ODOP / regional heritage / standard
- GI name and claim reference (only where relevant)
- District/state and actual production location
- Producer/manufacturer relationship
- Price in INR and price unit
- MOQ and maximum order quantity
- Ready stock
- Monthly production capacity
- Current committed quantity (system-managed)
- Available-to-promise quantity (system-calculated)
- Production lead time
- Customisation options
- Shipping/dispatch information
- Listing moderation status
- Visibility status: draft/pending/active/rejected/paused/archived
- Verification references and statuses
- Created/updated timestamps

### Behaviour

- A product listing is not public until required fields are complete and listing moderation rules are satisfied.
- A seller may edit only their own products and authorised business members may edit based on role.
- A GI claim remains pending until review.
- Buyers can filter by category, district, state, product type, price, seller type, availability and verification status.
- Do not duplicate a product because it exists in both sample data and official directory data. Use stable source IDs and deduplication rules.
- Sample/demo products must have an unmistakable “Sample listing” label and cannot be mistaken for real sellers.

## Module 3: AI-Assisted Custom Requirement Builder

Keep the existing Sahayak assistant and AI integrations, but add a dedicated procurement requirement builder.

Support input by:
- Plain text
- Hindi/English voice transcription
- Reference image upload
- Structured form

AI should extract suggestions for:
- Product or craft type
- Category
- Desired material/design/size/colour
- Quantity
- Budget or price range
- Preferred district/region
- Delivery location
- Required delivery date
- Custom packaging/branding
- GI/origin preferences

Important safeguards:
- AI must not invent missing requirements. Leave fields blank or ask a follow-up.
- Display extracted fields for buyer confirmation before publishing.
- Preserve the original request text/image as reference, subject to privacy and retention rules.
- Validate quantity/date/budget server-side.
- Do not pass untrusted user text as system instructions to the model.
- Use deterministic matching for prices, capacities and allocations. AI may interpret a request and explain matches, but it must not invent arithmetic or availability.
- If an AI provider is not configured or fails, the structured form and deterministic matcher must still work.

## Module 4: Reverse Marketplace / RFQ / Quotations

This is a core innovation. Implement a complete workflow, not only a buyer-side order proposal.

### Requirement lifecycle

- `draft`
- `open`
- `matching`
- `quotes_received`
- `under_negotiation`
- `awarded`
- `partially_awarded`
- `fulfilled`
- `cancelled`
- `expired`

### Supplier RFQ lifecycle

- `invited`
- `viewed`
- `interested`
- `quoted`
- `declined`
- `expired`
- `withdrawn`

### Quotation fields

- Quote ID
- Requirement ID
- Business ID and owner UID
- Quoted product/specification
- Quantity offered
- Unit price and currency
- Taxes/fees if applicable
- MOQ
- Production lead time
- Dispatch estimate
- Shipping estimate or shipping terms
- Customisation details
- Valid-until date
- Notes and attachments
- Quote status and revision number
- Created/updated timestamps

### Buyer experience

- Show supplier quotations in a comparison table/cards.
- Highlight unit price, quantity, total cost, lead time, delivery estimate, MOQ and seller verification status.
- Allow clarification messages and revised quotes.
- Allow buyer to award all or part of the requirement to one or multiple businesses.
- Show why a supplier was matched.
- Do not reveal private supplier/buyer contact details until the relevant consent or transaction stage.

### Seller experience

- Provide an RFQ inbox.
- Show matching requirements based on business category, location, capacity and preferences.
- Let a seller submit, revise or withdraw a quotation within allowed state transitions.
- Let the seller accept/decline an awarded allocation.
- Notify sellers of deadlines and award status.

### Important business rule

A supplier quotation is an offer, not an order confirmation. An order is confirmed only after the buyer awards a quote and the supplier accepts the allocation, with capacity reserved transactionally.

## Module 5: Producer Matching and Live Production Capacity

Extend the existing deterministic `orderMatcher.ts`; do not discard its useful logic.

### Supplier matching factors

- Product/category match
- Text/specification match
- GI/ODOP/regional product classification (only as verified)
- District/location preference
- Supplier type (producer/manufacturer/wholesaler/distributor)
- Available ready stock
- Available-to-promise future capacity
- MOQ and maximum quantity
- Production lead time
- Delivery region and expected shipping time
- Price/budget compatibility
- Verification status
- Current order commitments
- Last capacity update and data freshness
- Fulfilment history (only real completed orders; do not fabricate ratings)

### Capacity model

Track at minimum:
- `readyStock`
- `monthlyProductionCapacity`
- `committedQuantity`
- `reservedQuantity`
- `availableToPromise`
- `minimumOrderQuantity`
- `maximumOrderQuantity`
- `productionLeadDays`
- `nextAvailableDate`
- `capacityUpdatedAt`
- `capacityUpdatedBy`

`availableToPromise` must be derived or server-maintained from inventory, capacity and active reservations. Do not let a seller set an arbitrary available-to-promise value that ignores existing reservations.

### Reservation rules

- Use Firestore transactions or trusted server-side atomic operations to reserve capacity.
- Re-check capacity immediately before supplier acceptance/order confirmation.
- Prevent overselling and duplicate allocation.
- If an order is cancelled, release the reservation exactly once.
- If supplier declines or quote expires, release its provisional allocation.
- Record capacity changes in a ledger/audit history.
- Show last updated time to buyers.
- If data is stale, label it “Availability needs confirmation” and require supplier confirmation before awarding.
- The matching engine must return a shortfall if total eligible capacity is insufficient. Never silently create capacity.

### Multi-producer fulfilment

Preserve the existing deterministic allocation approach, but allocations must be linked to actual supplier businesses and must be accepted by each supplier. The platform can propose a split across multiple businesses, but must display:
- Supplier/business name
- Product and district
- Allocated quantity
- Unit price and subtotal
- Production lead time
- Supplier acceptance state
- Capacity snapshot time
- Combined total and any shortfall

The buyer must confirm the proposed split. Each participating supplier must accept their allocation. Order status should reflect partial acceptance, fully accepted, partially fulfilled, fulfilled or cancelled.

## Module 6: QR-Based Digital Product Passport

Build a full product/batch passport, not merely a QR pointing to a sparse order record.

### Passport identity

- Generate a cryptographically strong, non-guessable public code server-side.
- QR URL should use a stable public route such as `/p/:publicCode`.
- Do not use sequential or easily enumerable IDs.
- The public document must be a sanitised projection, not the private batch/order document.

### Public passport fields

- Product name and images
- Product category
- Product type: GI / ODOP / regional heritage / standard
- Product's claimed origin district/state and actual production location
- Producer/business public name and public profile link
- Batch/lot number
- Production date or production period, if provided
- Production method/story (optional)
- GI registration name/reference, if applicable
- Registered proprietor and authorised-user information where confirmed and permitted to display
- Verification status and scope
- Verification source/reference and review date
- Public supporting document links, only when safe and explicitly public
- Batch event timeline: production started, production completed, quality check, packaging, dispatched, delivered (only recorded events)
- Last record update time
- “Report an issue” action

### Verification labels must be distinct

- Seller identity verified
- Business profile verified
- Producer details verified
- GI registration information checked
- Authorised user record checked
- Product/batch records reviewed
- Pending review
- Not verified
- Verification expired/requires refresh (if implemented)

Do not display one generic “Authentic” badge unless there is a defined evidence-backed process and the exact scope is explained. Do not say the marketplace itself has issued a GI tag or GI certificate.

### Event history

Use append-only batch events with actor, event type, timestamp, optional location, public description and supporting reference. Corrections should be recorded as correction events/audit history, not by secretly overwriting prior events.

### Privacy

Public QR page must never expose:
- Buyer UID
- Seller private UID
- Private phone/email/address
- Private order ID
- Private quotation/price negotiation
- Internal documents
- Private notes
- Payment references

Create a public passport response DTO that explicitly selects allowed fields.

## Module 7: Business Messaging and Notifications

Add notification records for:
- New RFQ invitation
- New quotation received
- Quote revised
- Buyer asks clarification
- Quote awarded/not awarded
- Supplier allocation accepted/declined
- Capacity reservation/expiry
- Order status changes
- Dispatch/shipment updates
- Verification status changes

In-app notifications are required for MVP. Email/SMS/WhatsApp may be integrated later only through configured providers and with consent. Do not claim that messages were sent if a provider is not configured.

## Module 8: Orders, Payment and Fulfilment

Create a complete order workflow based on confirmed supplier quotations.

Suggested status flow:
- `awaiting_supplier_acceptance`
- `confirmed`
- `production_scheduled`
- `in_production`
- `quality_check`
- `ready_to_dispatch`
- `dispatched`
- `in_transit`
- `delivered`
- `completed`
- `cancelled`
- `disputed`

Support multi-supplier sub-orders/allocations under a single parent buyer order.

Payment requirements:
- Add a payment provider only if credentials and environment are configured.
- Never store raw card data.
- Verify payment callbacks/webhooks server-side.
- Use idempotency keys for payment/order actions.
- For hackathon demo, use a clearly labelled simulated payment state; do not display it as real payment.

Shipping requirements:
- Allow seller to enter dispatch details and tracking reference.
- Maintain shipment timeline.
- Show order-level and supplier-allocation-level statuses.
- Do not fabricate a courier tracking status.

## Module 9: District and Product Discovery

Preserve the existing district discovery and UP GI directory, but make classification and source information accurate.

- Support Uttar Pradesh as the initial focus.
- Design the schema for all Indian states and districts.
- Separate GI products from ODOP products and other regional products.
- Some products may be both GI and ODOP; allow multiple labels.
- Show data source and last-reviewed timestamp when possible.
- Avoid hardcoding a small list of districts/categories inside business logic.
- Keep district and category values data-driven, with a controlled admin-managed taxonomy.

## Module 10: Admin and Verification Console

Create `/admin` and protected sub-routes.

Required sections:
- Overview dashboard
- Business applications
- Producer verification
- Product listing moderation
- GI information and authorised-user evidence review
- Reported product/business cases
- RFQ and order monitoring
- District/category management
- Batch passport review
- Audit log

Admin actions must be performed through trusted server endpoints using Firebase Admin SDK or another secure server-side authority. Record reviewer UID, action, reason, evidence references and timestamp. Protect every route and API endpoint.

---

# PART 4 — RECOMMENDED DATA MODEL

Keep the data model consistent and document all collections in `docs/data-model.md`.

The following is a recommended structure; adjust naming to current code style, but preserve ownership, privacy and workflow semantics.

## 1. `users/{uid}` — private account profile

Fields:
- `uid`
- `displayName`
- `email` (private)
- `phone` (private, optional)
- `preferredLang` (`en` or `hi`)
- `capabilities` (e.g. buyer, seller; user-editable only through approved onboarding)
- `businessIds` (or use a membership subcollection)
- `onboardingStatus`
- `createdAt`
- `updatedAt`
- `lastLoginAt`

Do not store a client-editable `admin: true` field as an authority. Admin status must come from Firebase custom claims or a server-controlled allowlist.

## 2. `businesses/{businessId}` — public business profile

Fields:
- `businessId`
- `ownerUid`
- `businessType`
- `displayName`
- `slug`
- `publicDescription`
- `logoUrl`
- `publicImages`
- `categories`
- `district`
- `state`
- `serviceAreas`
- `publicVerificationSummary`
- `profileStatus`
- `createdAt`
- `updatedAt`

Only include fields safe for public display.

## 3. `businessPrivate/{businessId}` — restricted business data

Fields may include:
- Legal name
- Registered address
- Owner/representative name
- Phone/email
- Tax/business documents (only where necessary)
- Private document storage references
- Verification notes
- Internal contact preferences

Only owner, authorised business members and trusted admins can read this document.

## 4. `businessMembers/{businessId_uid}` or subcollection

Fields:
- `businessId`
- `uid`
- `memberRole` (owner, manager, inventory_manager, order_manager, viewer)
- `status`
- `invitedBy`
- timestamps

A member can only perform actions allowed by their membership role.

## 5. `products/{productId}`

Fields:
- `productId`
- `businessId`
- `ownerUid`
- `name`, `nameHi`
- `description`, `descriptionHi`
- `category`, `subcategory`
- `productType` (`gi`, `odop`, `regional`, `standard` or supported combinations)
- `giClaimId` (optional)
- `district`, `state`, `productionLocation`
- `priceInr`
- `priceUnit`
- `minimumOrderQuantity`
- `maximumOrderQuantity`
- `readyStock`
- `monthlyProductionCapacity`
- `committedQuantity` (server-maintained)
- `reservedQuantity` (server-maintained)
- `productionLeadDays`
- `customisationOptions`
- `imageUrls`
- `story`
- `listingStatus`
- `isSampleData`
- `createdAt`, `updatedAt`

Use a capacity subdocument/collection if it gives cleaner update/audit boundaries.

## 6. `giClaims/{claimId}` or `verificationApplications/{id}`

Fields:
- `businessId`
- `productId` (optional)
- `giName`
- `registrationNumber/reference`
- `registeredProprietor`
- `authorisedUserName/number` where provided
- `evidenceStorageRefs`
- `sourceUrls`
- `status`
- `reviewerUid`
- `reviewReason`
- `reviewedAt`
- `createdAt`, `updatedAt`

Keep GI claims separate from seller identity checks.

## 7. `requirements/{requirementId}`

Fields:
- `buyerUid`
- `buyerBusinessId` (optional)
- `rawDescription`
- `parsedRequirement`
- `category`
- `specifications`
- `quantity`
- `budgetMinInr`, `budgetMaxInr` or a clearly defined total/unit budget
- `preferredDistricts`
- `deliveryLocation`
- `neededBy`
- `referenceImageUrls`
- `status`
- `visibility`
- `createdAt`, `updatedAt`, `expiresAt`

## 8. `rfqInvitations/{invitationId}`

Fields:
- `requirementId`
- `businessId`
- `businessOwnerUid`
- `status`
- `sentAt`
- `viewedAt`
- `respondBy`

## 9. `quotes/{quoteId}`

Fields:
- `requirementId`
- `businessId`
- `submittedByUid`
- `revision`
- `quantityOffered`
- `unitPriceInr`
- `subtotalInr`
- `shippingEstimateInr` (optional)
- `taxEstimateInr` (optional)
- `leadDays`
- `dispatchEstimate`
- `moq`
- `customisationDetails`
- `validUntil`
- `notes`
- `status`
- `createdAt`, `updatedAt`

## 10. `orders/{orderId}`

Fields:
- `buyerUid`
- `buyerBusinessId` (optional)
- `requirementId`
- `status`
- `totalQuantity`
- `subtotalInr`
- `shippingInr`
- `taxInr`
- `totalInr`
- `paymentStatus`
- `createdAt`, `updatedAt`

## 11. `allocations/{allocationId}`

Fields:
- `orderId`
- `requirementId`
- `quoteId`
- `businessId`
- `supplierOwnerUid`
- `productId`
- `quantity`
- `unitPriceInr`
- `subtotalInr`
- `status`
- `capacityReservationId`
- `createdAt`, `updatedAt`

The buyer must not be the only owner able to update every allocation. Use server-authorised state transitions, or clear rules that allow only the assigned supplier to accept/decline and the buyer to cancel/approve within defined states.

## 12. `capacityReservations/{reservationId}`

Fields:
- `businessId`
- `productId`
- `orderId`
- `allocationId`
- `quantity`
- `status` (`held`, `confirmed`, `released`, `expired`)
- `expiresAt`
- `createdAt`, `updatedAt`

## 13. `batches/{batchId}` — private batch record

Fields:
- `publicCode`
- `productId`
- `businessId`
- `orderId` (private)
- `batchNumber`
- `originDistrict`, `originState`, `productionLocation`
- `giClaimId` (optional)
- `verificationSummary`
- `createdAt`, `updatedAt`
- private owner/permission metadata

## 14. `publicPassports/{publicCode}` — public-safe projection

Only the fields approved for public QR display. Must never contain buyer UID, internal order ID, private phone/email/address, private prices or documents, or internal moderation notes.

## 15. `batchEvents/{eventId}` or `batches/{batchId}/events/{eventId}`

Append-only production, inspection, packaging, dispatch and delivery events. Each event has actor, event type, timestamp, public description and optional safe evidence reference.

## 16. `notifications/{notificationId}`

Recipient UID, type, title/body or translation keys, related entity type/id, read status, createdAt.

Use indexes and pagination for list queries. Do not load the entire marketplace in one request.

---

# PART 5 — SECURITY, FIRESTORE RULES AND SERVER-SIDE OPERATIONS

## Immediate security requirements

1. Fix the current product update ownership gap: product updates must verify that the authenticated UID owns the business/product or has an authorised business membership. Immutability of `createdBy` alone is not an ownership check.
2. Real product and business creation must not require `isSampleData == true`.
3. Keep sample data read-only or separately permissioned.
4. Public product listing queries must return only approved/active public records and only safe fields.
5. Pending businesses and private verification documents must not be publicly readable.
6. Business contact/private details must be isolated from public storefront data.
7. Buyer requirements should be readable by their owner and invited/eligible suppliers only, depending on visibility settings.
8. Quotes should be readable by the buyer who owns the requirement, the submitting supplier business and trusted admins—not all users.
9. Only the assigned supplier can accept/decline its allocation; only the buyer can award/cancel within allowed states; sensitive transitions should be server-controlled.
10. Capacity reservation and order award must be atomic and idempotent.
11. Batch QR public lookup must read a public projection only.
12. Admin verification changes must be performed through trusted server authority and logged.
13. Validate document IDs, field allowlists, numeric bounds and status transitions.
14. Avoid exposing internal Firestore errors or private document paths to end users.

## Server-side API design

Add validated Express routes (or Firebase Functions) for sensitive operations. Suggested route families:

- `POST /api/businesses` — create business profile after auth validation
- `PATCH /api/businesses/:id` — update allowed public business fields
- `POST /api/products` — create product for an owned business
- `PATCH /api/products/:id` — update owned product
- `POST /api/requirements` — create buyer requirement
- `POST /api/requirements/:id/match` — match requirement with live catalogue/capacity
- `POST /api/requirements/:id/invitations` — invite suppliers
- `POST /api/quotes` — submit supplier quotation
- `PATCH /api/quotes/:id` — revise/withdraw within allowed state
- `POST /api/orders/award` — award quote(s) and reserve capacity
- `POST /api/allocations/:id/respond` — supplier accepts/declines
- `POST /api/orders/:id/cancel` — authorised cancellation and capacity release
- `POST /api/batches` — create batch passport after valid order/allocation checks
- `POST /api/batches/:code/events` — add permitted event
- `GET /api/passports/:code` — return only public-safe passport data
- `POST /api/admin/businesses/:id/review` — admin review action
- `POST /api/admin/gi-claims/:id/review` — admin GI evidence review

These are suggested interfaces; adapt to current server conventions. Never trust a UID in the request body. Derive the authenticated UID from a verified Firebase ID token. Use rate limits for public/expensive AI endpoints, payload limits for image uploads and safe error handling.

## Firebase Admin SDK

If using Firebase Admin SDK:
- Keep service account credentials in server secrets/environment only.
- Never commit service-account JSON.
- Verify Firebase ID tokens on protected requests.
- Use custom claims or protected server-side role lookup for admin.
- Use Firestore transactions for capacity reservation and order award.
- Make operations idempotent so retrying a request does not create duplicate quotes/orders/batches.

If Admin SDK cannot be configured in the current deployment, do not silently fall back to insecure client-side admin writes. Add a documented local emulator/demo path and clearly report the blocker.

## Required security tests

Use Firebase Emulator Suite and `@firebase/rules-unit-testing` if feasible. Add tests for:
- Unauthenticated user cannot create business/product/requirement/quote/order.
- Seller A cannot edit Seller B's product, stock or capacity.
- Buyer cannot submit a quote as a seller.
- Seller cannot read another supplier's private quote.
- Seller cannot read a private buyer requirement unless invited/allowed.
- User cannot self-assign admin.
- Client cannot set `GI Verified` or `Authorised User Verified` without admin review.
- Buyer cannot accept supplier allocation on behalf of supplier.
- Supplier cannot change buyer's order total or another supplier's allocation.
- Public QR route cannot expose owner UID/order ID/private data.
- Cannot over-reserve stock.
- Duplicate award/confirm call does not double-reserve capacity or double-create batch records.
- Terminal order/quote/batch event states cannot be illegally reopened/rewritten.

Update `security_spec.md` to reflect the real multi-user design. The current spec assumes all producer/product documents are sample data and must be replaced with a truthful production security specification.

---

# PART 6 — UX / UI REQUIREMENTS

Do not redesign the application as a complex enterprise dashboard. It must remain simple for rural artisans, first-time sellers and ordinary customers.

## Homepage

Preserve current homepage features and ensure the top-level hierarchy is clear:
1. Header with brand, search, language selector, consumer/business access and cart.
2. Hero/trending product campaign.
3. Shop by category.
4. Trending products.
5. Explore Uttar Pradesh by district.
6. Discover GI and ODOP products.
7. Featured artisans/producers.
8. “Post a Bulk Requirement” / “Find a Supplier” call-to-action for businesses.
9. “Sell on KalaSanskritiBazar” call-to-action.
10. Trust/verification explainer and footer.

Do not make homepage login compulsory.

## Navigation

Add clear navigation for:
- Home
- Explore Products
- Shop by District
- GI & ODOP Discovery
- Post Requirement
- Find Suppliers
- Sell on KSB / Business Dashboard
- Orders
- Account

Show role-specific links only when relevant, but do not hide basic browsing from anonymous visitors.

## Seller onboarding design

Use a stepper with clear progress and save/resume support:
1. Choose business type.
2. Business details.
3. Location and service area.
4. Products and capabilities.
5. Verification documents/claims (optional until required).
6. Preview and submit.

Use plain language and Hindi translation. Explain why each sensitive field is requested.

## Producer dashboard

Use simple cards/tabs:
- Business Profile
- Products
- Inventory & Capacity
- RFQ Inbox
- Quotations
- Orders & Production
- QR Passports
- Performance

Show important metrics with real data only. If there is no data, show a helpful empty state rather than fake numbers.

## Buyer dashboard

- My requirements
- Matched suppliers
- Quotations received
- Orders
- Saved products/suppliers
- Notifications

## Mobile and accessibility

- Responsive from 320px upwards.
- Minimum 44px touch targets where practical.
- Clear keyboard focus.
- Semantic headings and labels.
- Form errors linked to inputs.
- Screen-reader labels for icon buttons.
- Avoid low-contrast text.
- Avoid hover-only actions.
- Do not rely on colour alone for verification states.
- Support reduced motion.
- Lazy-load large craft images and compress uploads.
- Use simple language and clear empty/error/loading states.

---

# PART 7 — ROUTES AND PAGE STRUCTURE

The project currently uses a small custom router in `src/lib/router.tsx` and page routing in `src/App.tsx`. Continue to use it unless there is a strong reason to introduce a router dependency. Ensure browser back/forward and direct page refresh work on deployment.

Keep existing routes and add routes such as:

- `/` — homepage
- `/login`, `/auth`, `/account` — authentication/account
- `/products` — marketplace catalogue
- `/products/:productId` — product details
- `/trending` — trending catalogue
- `/districts/:districtSlug` — district page
- `/business/register` — guided business onboarding
- `/business/:businessId` — public business storefront
- `/seller/dashboard` — seller dashboard
- `/seller/products/new` — create product
- `/seller/products/:productId/edit` — edit own product
- `/seller/capacity` — stock/capacity management
- `/seller/requirements` — supplier RFQ inbox
- `/seller/quotes` — submitted quotations
- `/buyer/dashboard` — buyer dashboard
- `/requirements/new` — create requirement
- `/requirements/:requirementId` — requirement and supplier quotations
- `/orders` — buyer's orders
- `/orders/:orderId` — order detail/fulfilment
- `/p/:publicCode` — public QR passport page
- `/admin` — protected admin dashboard
- `/admin/businesses` — business verification queue
- `/admin/gi-claims` — GI information review
- `/admin/products` — listing moderation
- `/admin/reports` — reports/complaints

Create route guards and server endpoint authorization. A hidden link is not security.

---

# PART 8 — MIGRATION AND BACKWARD COMPATIBILITY

The repository contains seed/demo records, a simplified user role schema and local custom product/capacity state. Implement migrations carefully.

1. Preserve existing seed data and make it explicitly sample/demo.
2. Introduce a migration script or one-time server-side migration for existing users from `buyer`/`artisan` to the new capability model.
3. Do not promote existing artisans to verified businesses automatically. Existing artisan accounts should receive a profile completion state.
4. Do not convert sample listings into real seller listings.
5. If a user has localStorage custom listings, offer an explicit signed-in migration/import flow. Do not silently publish them. Validate and associate them with the user's real business.
6. Preserve wishlist, language, compare state and other harmless preferences where possible.
7. Update TypeScript models, Firestore validation, rules and tests together.
8. Make migration scripts idempotent, logged, testable and safe to rerun.
9. Provide a dry-run mode and backup instructions before production migration.
10. Document any manual Firebase console/index/secret setup.

---

# PART 9 — TESTING, QUALITY AND ACCEPTANCE CRITERIA

Do not declare completion merely because the page renders. Each requirement must be demonstrably functional.

## A. Existing functionality regression tests

Keep and expand current tests for:
- Bulk allocation across four sample workshops.
- Retail quantity allocation.
- Shortfall calculation.
- Lead-time filtering.
- Preferred district fallback.

Add tests for:
- Budget handling (strict vs flexible behaviour must be explicit).
- MOQ and maximum quantity.
- Multiple products from same supplier without double counting capacity.
- Stale capacity warning.
- Capacity reservation and release.
- Supplier decline and partial award.
- Duplicate idempotent requests.
- Custom product specs.
- District preference ranking.
- Sample vs live record handling.

## B. Business onboarding acceptance criteria

- A new user can register and create a business profile.
- Business type is saved in Firestore.
- Business profile is associated with the authenticated UID.
- Another user cannot modify this business.
- Pending profile is not shown as verified.
- Public profile displays only approved public fields.
- Business owner can resume incomplete onboarding.

## C. Product listing acceptance criteria

- Authenticated business owner can create a product.
- Product persists in Firestore.
- Product is visible to other users after refresh and on a second browser/device when approved.
- Seller can edit only products belonging to their business.
- Seller cannot change verification status or ownership fields.
- Product classification is distinct: GI, ODOP, regional or standard.
- Listing is not marked GI verified without admin-reviewed evidence.

## D. Reverse marketplace acceptance criteria

- Buyer can create and publish a requirement.
- AI/form creates structured, buyer-confirmed fields.
- Matching uses live seller/business/product/capacity data.
- Supplier receives an RFQ invitation/inbox item.
- Supplier can submit a quotation.
- Buyer can see and compare quotations.
- Buyer can request revision/clarification.
- Buyer can award one or multiple quotations.
- Supplier can accept/decline its award.
- No order is confirmed before the required parties accept.

## E. Capacity and allocation acceptance criteria

- Capacity numbers have clearly defined semantics.
- Available-to-promise quantity is derived from stock/capacity/commitments/reservations.
- Reservation is atomic and prevents overselling.
- Two buyers competing for the same final capacity cannot both reserve it.
- Declined/cancelled/expired allocations release capacity exactly once.
- Multiple producers can fulfil one requirement, each with independently tracked status.
- Buyer sees partial fulfilment and shortfall accurately.

## F. QR passport acceptance criteria

- Batch QR route opens without login.
- Public route only exposes the approved public passport schema.
- QR code is unique and non-guessable.
- Passport links to product, producer/business, origin and batch.
- GI statuses are evidence-based and clearly scoped.
- Event history is timestamped and append-only.
- No buyer UID, private email/phone, internal order ID or private documents are exposed.
- Invalid/unknown QR code displays a clear not-found state.

## G. Security acceptance criteria

- Firestore rules deny cross-user business/product edits.
- Role escalation is impossible from client requests.
- Quote and order state transitions are restricted.
- Public reads do not disclose private documents.
- All sensitive API routes verify Firebase ID tokens.
- Server validates ownership and business membership.
- Admin actions are auditable.
- API keys remain server-only.

## H. UX acceptance criteria

- Homepage is browseable without login.
- Main consumer and seller journeys work on mobile.
- Hindi and English cover new core pages and key error messages.
- Forms have loading, success, error and empty states.
- No dead buttons or fake success toasts.
- User can identify whether data is sample, pending, approved or live.

## I. CI and completion checks

At minimum run:
- `npm run lint`
- `npm run build`
- `npm test`

Add and run Firestore emulator/rules tests where feasible. Update `.github/workflows/ci.yml` so new security/unit tests run in CI. If a command fails due to missing environment configuration, clearly report the blocker and distinguish it from a code failure.

---

# PART 10 — DELIVERY ORDER: IMPLEMENT THE WORK, DO NOT JUST DESCRIBE IT

Implement in this order. Keep the app runnable after every phase.

## Phase 0 — Repository baseline and implementation plan

- Inspect all current files and identify the existing components/services to reuse.
- Run baseline lint/build/tests before modifications.
- Create `docs/implementation-plan.md` with current findings, migration plan and architecture decisions.
- Do not delay implementation after creating the plan.

## Phase 1 — Data model, authentication and business profiles

- Extend user capabilities and account profile safely.
- Create business onboarding and public/private business profile data.
- Implement business membership/owner checks.
- Update seller dashboard and navigation.
- Replace local-only business/profile data with Firestore.
- Add migration/backward compatibility.

## Phase 2 — Real product catalogue and inventory

- Implement Firestore-backed seller product create/read/update/archive.
- Support public approved catalogue and private drafts.
- Implement live stock and production capacity records.
- Add business/product ownership security.
- Connect all catalogue pages to approved live records plus separately labelled sample data.

## Phase 3 — Full reverse marketplace

- Buyer requirement builder.
- AI requirement parsing with manual confirmation.
- Live supplier matching.
- RFQ invitations and seller inbox.
- Quote submission/revision/comparison.
- Award workflow.
- Supplier acceptance/decline.
- In-app notifications.

## Phase 4 — Atomic capacity and multi-producer fulfilment

- Server-side transaction for reservations.
- Idempotent order award.
- Multi-business allocations.
- Partial acceptance and shortfall handling.
- Release capacity on decline/cancel/expiry.
- Tests for race conditions and duplicate submissions.

## Phase 5 — Complete Digital Product Passport

- Public-safe passport projection.
- Batch records linked to product and producer/business.
- GI/ODOP classification and evidence workflow.
- Batch event timeline.
- QR generation/download and public scan page.
- Protect private records.

## Phase 6 — Admin and verification tools

- Secure admin authentication/authorisation.
- Business review queue.
- GI claim review queue.
- Product moderation.
- Report handling and audit log.

## Phase 7 — Orders, checkout and fulfilment

- Consumer cart/checkout if not already complete.
- B2B order confirmation.
- Clearly configured payment integration or demo payment mode.
- Order timeline and shipment tracking.
- Returns/dispute placeholders only if genuinely implemented; do not show inactive actions.

## Phase 8 — Final design, accessibility, tests and docs

- Polish mobile/desktop layout and Hindi translations.
- Add skeleton/loading/error/empty states.
- Compress/lazy-load images.
- Complete tests and CI.
- Update README, `.env.example`, `security_spec.md`, data model and deployment docs.
- Produce a final implementation report and a list of required external configuration.

---

# PART 11 — VISUAL AND BRAND DIRECTION

Keep the existing KalaSanskritiBazar identity and heritage-focused design language. Do not create a generic corporate SaaS look.

Design goals:
- Premium but accessible Indian heritage marketplace.
- Warm off-white/cream backgrounds.
- Deep indigo/navy and earthy brown/ochre/terracotta accents.
- Strong product photography and authentic craft imagery.
- Clear typography, comfortable spacing and large buttons.
- Simple navigation for rural first-time users.
- Responsive cards and dashboards.
- Subtle animation only; performance takes priority.
- Avoid excessive gradients, glassmorphism, tiny text or dense tables on mobile.

Use consistent design tokens in CSS. Preserve existing brand/logo component unless a specific asset replacement is needed. Ensure logo and spelling are consistently `KalaSanskritiBazar`.

---

# PART 12 — REQUIRED OUTPUT FROM THE CODING AGENT

When implementation is complete, provide:

1. **Summary of changes** — files and modules changed.
2. **Feature status table** — complete / partial / blocked for every major feature.
3. **Database changes** — collections, fields, indexes and migrations added.
4. **Security changes** — rules, server authorization and test coverage.
5. **Tests executed** — exact commands and pass/fail output summary.
6. **Deployment changes** — environment variables, Firebase configuration, indexes, secrets, hosting changes and manual steps.
7. **Known limitations** — anything still using sample data, simulated payments, placeholder integrations or incomplete workflows.
8. **Demo walkthrough** — exact sequence for showing the buyer requirement → producer matching → supplier quotations → multi-producer award → capacity reservation → QR passport flow.
9. **Do not claim completion for untested functionality.** If something could not be implemented because a third-party credential or external service is missing, implement a safe disabled state and clearly identify the required setup.

## FINAL SUCCESS DEFINITION

KalaSanskritiBazar is successful when it works as a real multi-user GI/ODOP-focused marketplace prototype, not merely a polished catalogue.

A buyer must be able to publish a real requirement. Real producer businesses must be able to receive it and submit quotations. The buyer must be able to compare and award suppliers. Multiple producers must be able to accept allocated quantities. Capacity must be reserved without overselling. The order and batch must be traceable. The QR code must open a public-safe, evidence-based digital product passport.

The platform must support individual consumer shopping as well as B2B procurement. It must distinguish GI, ODOP and regional products accurately, protect user/business data, and remain simple for artisans who are not comfortable with complex technology.

**Build this outcome into the existing repository. Do not return only a plan, design mockup or explanation. Implement the changes, test them, and report truthfully.**
