# Two-Developer Branch, Preview & Cloud Run Release Workflow

KalasanskritiBazar serves 42 UP GI districts (85+ GI tags), Hero Carousel, Trending, Visual Search + category filters, Retail (1–10) vs Bulk (10+) toggle, up-to-3 Compare bar, Firestore Saved List & Quick Reorder, `/producer` voice + photo listing, `/p/:code` batch QR, and Sahayak AI from a single Express + Vite server (`server.ts`).

## 1. Daily Branch Flow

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
   npm run lint && npm test && npm run build
   ```
4. Open a PR to `main`. GitHub Actions (`.github/workflows/ci.yml`) runs:
   - `npm run lint` (`tsc --noEmit`)
   - `npm run build` (`vite build`)
   - `npm test` (`vitest run`)
   - Secret-pattern scan (blocks `sk-*`, `AIza*`, `ghp_*`, private keys, or `GEMINI_API_KEY`/`DEEPSEEK_API_KEY` inside `src/`)
5. Merge once CI is green and required reviewer(s) from `CODEOWNERS` approve.

## 2. Single-Owner Cloud Run Release (`kalasanskritibazar` · `asia-east1`)

Designate **one release owner per sprint/week** so simultaneous deploys never race or overwrite secrets.

Pre-deploy checklist:
1. Pull latest `main`: `git checkout main && git pull origin main`
2. Run full verification:
   ```bash
   npm run lint && npm test && npm run build
   NODE_ENV=production PORT=3099 node server.ts   # confirm /api/health returns {"ok":true,...}
   ```
3. Confirm secrets are configured in **Cloud Run / AI Studio Secrets** (never in git):
   - `GEMINI_API_KEY`
   - `DEEPSEEK_API_KEY` (optional)
   - `DEMO_PASSCODE` (optional)
   - `APP_URL`
4. Deploy service `kalasanskritibazar` in region `asia-east1` (via AI Studio Publish or your Cloud Run pipeline).
5. Post-deploy smoke test:
   - `GET /api/health` returns `200 {"ok":true,"products":109,"producers":54}`
   - Homepage loads hero, trending, search, and हिं/EN toggle cleanly on 360px mobile
   - Sahayak AI answers a craft search, bulk split, and producer-contact policy question cleanly
   - `/p/:code`, `/producer`, `/orders`, and Visual Search open without console errors

### Node 22 Production Startup Gotcha
Because `package.json` uses `"start": "node server.ts"`, local relative TypeScript imports in `server.ts` and `src/data/upGiDirectory.ts` **must keep explicit `.ts` extensions**. If Cloud Run ever fails with `ERR_MODULE_NOT_FOUND`, check the newest import in `server.ts`.

## 3. Optional Firestore Dev/Staging Isolation (Protect Demo Records)

To prevent test orders, batch QR records, or producer edits from clobbering shared demo records:
- **Recommended option A (Separate Firebase project/database)**: create a staging Firestore DB for development and point local `.env` / test config to it.
- **Recommended option B (Collection prefixing)**: when writing new Firestore helpers, read an optional prefix (e.g., `FIRESTORE_COLLECTION_PREFIX="dev_alice_"` on the server or `import.meta.env.VITE_COLLECTION_PREFIX` on the client, defaulting to `""` in production) and map collection names like `${prefix}orders`, `${prefix}batches`, and `${prefix}producers`.
  - Keep `firestore.rules` aligned for any prefixed staging collections before deploying rules via `deploy_firebase`.
  - Never commit test seed data or staging IDs into the production branch.

## 4. Recommended GitHub Branch Protection Settings

On GitHub (`Settings > Branches > Add rule` for `main`):
- Require a pull request before merging (1 approval, dismiss stale reviews)
- Require **Require review from Code Owners** (after replacing handles in `CODEOWNERS`)
- Require status check **CI (`verify`)** to pass before merging
- Block force pushes and branch deletions
