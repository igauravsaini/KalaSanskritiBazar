# Contributing to KalasanskritiBazar

This repository is structured so two developers can build in parallel without merge collisions or Cloud Run regressions.

## Two-Developer Ownership Split

| Area | Owner | Primary Paths |
| --- | --- | --- |
| **Frontend / UX** | **Dev A** | `src/components/`, `src/pages/`, `src/assets/`, `src/index.css`, `index.html`, `public/`, `src/lib/i18n.ts`, `src/lib/format.ts`, 360px mobile layout, EN/हिं copy |
| **Backend / AI / Data** | **Dev B** | `server.ts`, `/api/chat`, `/api/health`, `/api/search-by-image`, `src/lib/orderMatcher.ts`, `src/lib/orderService.ts`, `src/lib/batchService.ts`, `src/lib/catalogService.ts`, `src/lib/userService.ts`, `src/data/`, `firestore.rules`, `src/lib/__tests__/` |
| **Shared Contracts & Config** | **Both (A + B)** | `src/types/`, `package.json`, `tsconfig.json`, `vite.config.ts`, `.github/`, `.env.example`, `CODEOWNERS` |

### Shared Types Rule
All shared data contracts live under `src/types/` (`catalog.ts` for marketplace entities, `assistant.ts` for Sahayak chat / visual search / bulk-order plans, and `index.ts` as the barrel export).
- If you need a new field or API shape, open a tiny contract PR first touching only `src/types/` and get both devs to approve before building UI + server against it.
- Keep explicit `.ts` extensions on local imports inside `server.ts` and `src/data/upGiDirectory.ts` so `NODE_ENV=production node server.ts` runs cleanly on Cloud Run (Node 22).

## Local Checks (Required Before Opening a PR)

```bash
npm install
cp .env.example .env   # fill local keys if needed; never commit .env
npm run dev            # starts Express + Vite middleware on http://localhost:3000
```

Run all checks before pushing:

```bash
npm run lint           # TypeScript check (tsc --noEmit)
npm test               # Vitest unit tests (orderMatcher & deterministic math)
npm run build          # Production Vite build
```

## Branching & Pull Requests

1. Never push directly to `main`.
2. Create short-lived branches:
   - Dev A: `feature/fe-<short-topic>` or `fix/fe-<short-topic>`
   - Dev B: `feature/be-<short-topic>` or `fix/be-<short-topic>`
3. Keep PRs scoped to your owned folders. If a task crosses into the other dev's directory, split it or tag both devs for review.
4. Wait for the **CI** workflow (`.github/workflows/ci.yml`) to pass before merging.
5. Only the designated release owner merges to `main` and deploys to Cloud Run (see `docs/dev-workflow.md`).

## Secrets & Honesty Rules

- Real API keys (`GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `DEMO_PASSCODE`) live strictly in **Cloud Run / AI Studio Secrets** or untracked local `.env`.
- Never place private keys in `src/`, `VITE_*` variables, logs, or PR descriptions.
- Preserve `"Sample data"`, `"Not Yet Verified"`, and QR authenticity disclaimers in footers, batch pages, and producer-contact responses.
