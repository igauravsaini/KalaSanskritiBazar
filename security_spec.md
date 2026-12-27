# KalasanskritiBazar Security Specification

## Data Invariants
1. All `producers` and `products` contain zero PII (no emails, phone numbers, or home addresses).
2. All `producers` have `verification == "Not Yet Verified"` and `isSampleData == true`.
3. `products.producerId` must reference an existing producer document (or be committed atomically alongside it via `existsAfter`).
4. `products.available` is an integer between `0` and `100000`, and `capacityUpdatedAt` must equal `request.time` on writes.
5. `meta/seed` can only be created once and never overwritten or deleted by clients.
6. `requirements`, `orders`, `allocations`, and `batches` are owned by `request.auth.uid` (`ownerId`).
7. `orders` transitions strictly: `proposed -> accepted | cancelled`, `accepted -> confirmed | cancelled`. `confirmed` and `cancelled` are terminal.
8. `allocations` transitions strictly: `pending -> accepted | declined | released`, `accepted -> released`. `declined` and `released` are terminal.
9. All `create` timestamps equal `request.time`; `ownerId`, `createdBy`, `requirementId`, `orderId`, `productId`, `producerId`, `createdAt` are immutable after creation.
10. Unauthenticated users can only `get` or bounded-`list` public non-PII catalog data (`isSampleData == true`) and single `batches` records by code for QR scans.

## Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated product create**: `{ name: "Fake", ... }` with `auth: null` -> DENIED.
2. **Shadow field on producer create**: valid producer + `{ isAdmin: true }` -> DENIED (`hasOnly`).
3. **Forged verification status**: producer with `verification: "GI Verified"` -> DENIED (enum gate).
4. **ID poisoning**: `GET /products/${'a'.repeat(500)}` -> DENIED (`isValidId`).
5. **Negative product capacity**: update `products/item-brass-1` with `available: -10` -> DENIED.
6. **Stale timestamp spoof**: create `requirements` with `createdAt: "2020-01-01"` -> DENIED (`request.time`).
7. **Cross-user order read**: User B lists `orders` with `ownerId == User A` -> DENIED (`resource.data.ownerId == request.auth.uid`).
8. **State shortcutting on order**: update `orders/o1` directly from `proposed` to `confirmed` -> DENIED.
9. **Terminal state reopen**: update `orders/o1` from `cancelled` to `accepted` -> DENIED.
10. **Immutable field mutation**: update `allocations/a1` changing `unitPriceInr` -> DENIED (`affectedKeys().hasOnly(['status'])`).
11. **Oversized story string**: create `products` with `story: 'x'.repeat(2000)` -> DENIED (`size() <= 1000`).
12. **Overwrite seed sentinel**: update or delete `/meta/seed` -> DENIED (`allow update, delete: if false`).
