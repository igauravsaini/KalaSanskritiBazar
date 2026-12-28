# Two-Developer Branch, Preview & Cloud Run Release Workflow

KalasanskritiBazar serves 42 UP GI districts (82 GI registry entries + 24 UP studio items = 106 total), Hero Carousel, Trending, Visual Search + category filters, Retail (1–10) vs Bulk (10+) toggle, up-to-3 Compare bar, Firestore Saved List & Quick Reorder, `/login/buyer` + `/login/producer` role-separated workspaces, `/producer` voice + photo listing, `/p/:code` batch QR, and Sahayak AI from a single Express + Vite server (`server.ts`).

## 1. Package Manager & Daily Branch Flow

This repository uses **Bun** (`bun.lock` is the authoritative lockfile; no `package-lock.json` is committed). CI (`.github/workflows/ci.yml`) uses `oven-sh/setup-bun@v2` and `bun install --frozen-lockfile`.

```text
main (protected, always deployable)
 ├── feature/fe-hero-spacing      (Dev A — UI/copy/360px layout)
 └── feature/be-visual-timeout    (Dev B — API/matcher/Firestore)
```

1. Sync before starting work:
   ```bash
   git checkout main && git pull origin main
   git checkout -b feature/fe-your-task   # or feature/be-your-task
   ```
2. Keep shared contract changes in a small standalone PR touching `src/types/` first.
3. Run locally before pushing:
   ```bash
   bun run lint && bun run test && bun run build
   ```
4. Open a PR to `main`. GitHub Actions (`.github/workflows/ci.yml`) runs:
   - `verify` job (Bun): `bun run lint` (`tsc --noEmit`), `bun run build` (`vite build`), `bun run test` (`vitest run`), and secret-pattern scan.
   - `rules-test` job (Java 21 + Firestore Emulator): runs `tests/rules/security.rules.test.ts` once `@firebase/rules-unit-testing` is added to `devDependencies`.
5. Merge once CI is green and required reviewer(s) from `CODEOWNERS` approve.

## 2. Firestore Emulator Rules Tests & Storage Setup

- **Local Rules Tests (requires Java 21 + Firebase CLI)**:
  ```bash
  bun add -D @firebase/rules-unit-testing
  bun run test:rules
  ```
- **Firebase Storage Setup** (required for private verification document uploads in `/business/register` Step 5):
  1. Enable **Firebase Storage** in the Firebase Console for project `thermal-granite-cdrm3`.
  2. Deploy `/storage.rules` (`firebase deploy --only storage`) and composite indexes (`firebase deploy --only firestore:indexes`).
  3. Until Storage is enabled in the console, document upload UI surfaces an honest error message instead of silently succeeding.

## 3. Legacy Record Migration (Dry-Run First)

Use `/scripts/migrate-legacy-records.ts` to backfill safe defaults, flag unowned legacy records `needs_review`, and preserve legacy `/p/:code` QR links:

```bash
# Dry-run (default — zero writes)
DRY_RUN=true npx tsx scripts/migrate-legacy-records.ts

# Apply safe non-destructive merges after reviewing output
DRY_RUN=false npx tsx scripts/migrate-legacy-records.ts
```

## 4. Single-Owner Cloud Run Release (`kalasanskritibazar` · `asia-east1`)

Designate **one release owner per sprint/week** so simultaneous deploys never race or overwrite secrets.

Pre-deploy checklist:
1. Pull latest `main`: `git checkout main && git pull origin main`
2. Run full verification:
   ```bash
   bun run lint && bun run test && bun run build
   NODE_ENV=production PORT=3099 node server.ts   # confirm /api/health returns {"ok":true,...}
   ```
3. Confirm secrets are configured in **Cloud Run / AI Studio Secrets** (never in git):
   - `GEMINI_API_KEY`
   - `DEEPSEEK_API_KEY` (optional)
   - `DEMO_PASSCODE` (optional)
   - `APP_URL`
4. Deploy `firestore.rules`, `firestore.indexes.json`, `storage.rules`, and Cloud Run service `kalasanskritibazar` in `asia-east1`.
5. Post-deploy smoke test:
   - `GET /api/health` returns `200 {"ok":true,...}`
   - Buyer, Producer, Admin, and anonymous `/p/:code` QR visitor flows behave cleanly on 360px mobile
   - Sahayak AI answers craft search, bulk split, and producer-contact policy questions cleanly

### Node 22 Production Startup Gotcha
Because `package.json` uses `"start": "node server.ts"`, local relative TypeScript imports in `server.ts`, `src/data/upGiDirectory.ts`, `src/lib/orderMatcher.ts`, and `src/lib/workflowValidation.ts` **must stay pure (zero Firebase imports)** and keep explicit `.ts` extensions when imported by `server.ts`.

## 5. Optional Firestore Dev/Staging Isolation (Protect Demo Records)

- **Option A (Recommended — separate Firebase project/database)**: create a staging Firestore DB for development and point local `.env` / test config to it.
- **Option B (Collection prefixing)**: prefix staging collections via `FIRESTORE_COLLECTION_PREFIX` / `VITE_COLLECTION_PREFIX` (defaulting to `""` in production) and keep `firestore.rules` aligned.

## 6. Recommended GitHub Branch Protection Settings

On GitHub (`Settings > Branches > Add rule` for `main`):
- Require a pull request before merging (1 approval, dismiss stale reviews)
- Require **Code Owner review**
- Require status check **CI (`verify`)** to pass before merging
- Block force pushes and branch deletions
