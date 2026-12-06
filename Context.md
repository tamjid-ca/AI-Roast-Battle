# Context.md — AI Roast Battle Continuity Ledger

> **Authoritative Project Record:** Read this file completely at the start of every session before modifying code. Never claim work is complete unless verified against real repository files and command output.

---

## Project overview

**AI Roast Battle** is a dark-mode-only social entertainment platform where users get roasted by AI, enter a Public Roast Arena, challenge friends or random users to 1v1 roast battles, vote with Fire / Mid / Trash reactions, earn points, ranks, titles, and badges on seasonal and all-time leaderboards, and interact socially.

### Mandatory Technical Decisions
- **Frontend:** Next.js `16.5.0` (App Router, Turbopack, `cacheComponents: true`), React `19.3.1`, TypeScript (strict + `noUncheckedIndexedAccess`), Tailwind CSS `4.3.3`, shadcn/ui (`radix-nova`), Framer Motion, Lucide Icons. **Dark mode only — no light mode and no theme toggle.**
- **Backend:** Next.js Route Handlers & Server Actions (Node.js default runtime for DB/AI/media), Zod validation, layered Service / Repository architecture.
- **Database:** **MongoDB is mandatory** (Mongoose `^8.24.0` + `mongodb ^6.20.0` for Auth.js adapter compatibility). Do **not** use PostgreSQL or Prisma. Do **not** assume standalone MongoDB supports multi-document transactions.
- **AI Provider:** **OpenRouter is mandatory** (`https://openrouter.ai/api/v1` via `openai` SDK, server-only, configurable via `OPENROUTER_MODEL` and `OPENROUTER_VISION_MODEL`). Never integrate directly with OpenAI/Anthropic/ElevenLabs.
- **Authentication:** Auth.js (NextAuth v5 beta) with `@auth/mongodb-adapter`, Credentials + optional Google OAuth, `session: { strategy: "jwt" }`, plus DB-verified authorization (`requireActiveSession()`, `requireModeratorSession()`).
- **Media Storage:** Cloudinary (server-signed uploads scoped to `session.user.id`, strict validation, server-side `destroy` on deletion/replacement).
- **MVP Infrastructure Boundary:** No Redis, WebSockets, Pusher, or background worker queues in MVP unless a later phase requires them.

---

## Current project status

- **Current Phase:** Phase 10 — Security Hardening, Performance, QA & Release Readiness (**Complete**)
- **Overall Completion:** **100%** (Phases 0–10 complete: full-stack AI Roast Battle platform hardened, SEO/metadata/error-boundaries/health-check configured, static/integration/production-build/Playwright E2E checks passing).

---

## Completed work

### Phases 0–4
- Planning/docs/skills, dark-only Next.js 16.5 design system, MongoDB/Auth.js/profiles/Cloudinary avatars, OpenRouter AI Roast Generator (`/generate`, `/api/roasts/*`, `test:live-ai`), and Public Arena/Hot-Seat/Comments/Reports/Blocks/Moderation (`/arena`, `/roasts/[id]`, `/admin/moderation`).

### Phase 5
- Centralized scoring rules, `Vote`, `PointLedger`, `Season`, `LeaderboardSnapshot`, Fire/Mid/Trash voting, `crowd_pleaser` badge, and All-Time/Seasonal `/leaderboard`.

### Phase 6
- 1v1 friend/random battles, `Battle`/`BattleParticipant`, paired OpenRouter AI roasts, community battle voting, atomic `finalizeBattle`, streaks/badges, and `/battles` UI.

### Phase 7
- Verified `OPENROUTER_VISION_MODEL`, created multimodal selfie prompts + Cloudinary selfie upload/delete lifecycle, consent/retention controls, and Selfie Vision tab in `/generate`.

### Phase 8
- Follow/unfollow social graph, `followers_only` profile unlock, Saved/Bookmarked Roasts, Hot Seat accept-loss & Revenge Roasts, Battle Comments, Notifications, and Daily Roast of the Day.

### Phase 9
- Roast Roulette quick-draw pairing, 4–8 participant Group Roast lobbies & early host start, multi-player OpenRouter prompts & tie-safe finalization, offline `1200x675` Canvas PNG Shareable Cards, and visibility-aware 10s Live Voting updates.

### Phase 10
- **Browser-Safe Domain Constants (`src/lib/constants.ts`):** Extracted `REPORT_REASONS`, `REPORT_STATUSES`, `REPORT_TARGET_TYPES`, `MODERATION_ACTIONS`, `PROFILE_VISIBILITIES`, `VOTE_REACTIONS`, `VOTE_TARGET_TYPES`, and `LEADERBOARD_SCOPES` from Mongoose model files into pure TypeScript, resolving client-bundle `mongoose.models.Report` evaluation errors in browser chunks.
- **Security & Auth Hardening:** Added `trustHost: true` (`src/lib/auth.config.ts`) for production/reverse-proxy Auth.js support, added `auth:login` brute-force throttling (`20 / 15min` per normalized identifier in `src/services/auth.service.ts`), enforced `secureUrl` publicId matching (`src/lib/cloudinary.ts`), added `parseJsonBody` + `SyntaxError`/`CastError` `400` mappings (`src/lib/api-response.ts`), and added strict `Content-Security-Policy` & `X-DNS-Prefetch-Control` headers (`next.config.ts`).
- **Health Check, Next 16 Boundaries & Error Recovery:** Implemented non-secret `GET /api/health` (`src/services/health.service.ts` + `src/app/api/health/route.ts`), added `await connection()` before dynamic Auth/DB calls in SSR Suspense boundaries (`session-slots.tsx`, `arena`, `battles`, `battles/[id]`, `leaderboard`, `generate`, `roasts/[id]`, `arena/requests/[id]`, `u/[username]`), removed unused Phase 1 `phase-placeholder.tsx`, updated Staging/Foundation badges to Live, and added dark-only `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/(app)/error.tsx`, `src/app/(app)/loading.tsx`, and `RouteErrorFallback`.
- **SEO & E2E Suite:** Created `src/lib/site-url.ts`, `src/app/robots.ts`, `src/app/sitemap.ts` (`"use cache"`), and `src/app/opengraph-image.tsx`; enriched root OpenGraph/Twitter metadata (`src/app/layout.tsx`) and `noindex` on `/admin/moderation`; added Vitest hardening tests (`tests/unit/phase10-hardening.test.ts`, `tests/integration/phase10-health-security-db.test.ts`) and Playwright E2E smoke tests (`playwright.config.ts`, `tests/e2e/smoke.spec.ts`).

---

## Current work

- **All Phases (0–10) Complete.** Platform verified cleanly across TypeScript, ESLint, Vitest unit + MongoMemoryServer integration tests, Next.js 16 production build, and Playwright Chromium E2E tests against `next start`.

---

## Pending work

- None within the Phase 0–10 MVP & Hardening roadmap. Post-release optional expansion items remain clean architectural extension points:
  - Optional future Voice Roast provider adapter (beyond current MVP scope)
  - Optional Redis / push pub-sub layer if real-time traffic later exceeds visibility-aware polling.

---

## Architecture decisions

1. **Write Unique Vote First, Mutate Counters Second:** `castVote` inserts `Vote` protected by unique index `{ voterId, targetType, targetId }` before incrementing `Roast` / `BattleParticipant` counters or recording `PointLedger`, preventing double-awards under concurrent POSTs without multi-document transactions.
2. **Atomic Zero-Floor Points Pipeline:** `ProfileRepository.applyPointsDelta` and `RoastRepository.adjustSaveCount` use MongoDB pipeline updates (`$max: [0, ...]`) so counters never dip below `0`.
3. **Seasonal Rankings Derived from `PointLedger`:** Active seasonal leaderboards aggregate `point_ledger` grouped by `(seasonId, userId)` joined with active `users` and `profiles`; completed seasons read archived `leaderboard_snapshots` when available.
4. **Atomic Conditional Battle Finalization (`voting_open -> finalizing -> finalized`):** `finalizeBattle` claims an exclusive `BattleModel` lock (with 60s stale recovery), inserts idempotent `PointLedger` records (`battle_finalize:<battleId>:<userId>` & `battle_streak:<battleId>:<userId>`), updates win/loss/draw stats/streaks/badges atomically, and resolves concurrent callers safely across 1v1, Roulette, and Group battles.
5. **Conditional Dual-Submit / Group AI Trigger:** `submitBattleBio` waits for all accepted contenders (`2` for 1v1/Roulette, `4..8` for Group), generates personalized roasts where `roastContent: null`, and transitions `awaiting_submissions -> voting_open` conditionally.
6. **Consent-First Vision Roasting & Ownership-Scoped Cloudinary Deletion:** Every selfie generation requires server-verified asset prefix ownership (`ai-roast-battle/selfies/<userId>/`), explicit `consentConfirmed: true`, immediate `destroyCloudinaryAsset` when `retainImage === false`, and `DELETE /api/uploads/[publicId]` prefix validation that also clears database `mediaAsset` references.
7. **Idempotent Social Edges & Non-Blocking Alert Dispatch:** Duplicate follows (`follows`) and bookmarks (`saved_roasts`) resolve cleanly via `E11000` handling without double-counting `saveCount` or spamming duplicate notifications; notifications enforce mutual block checks and `actorId !== recipientId` inside `dispatchNotificationSafely`.
8. **Offline Canvas PNG Share Cards & Visibility-Aware Polling:** Shareable cards render locally on `<canvas>` (`1200x675`) with zero external CORS issues; live voting polls every `10s` only while `document.visibilityState === "visible"` without introducing Redis or WebSockets during MVP.

---

## Database status

- **Collections Implemented & Indexed:**
  - `users`, `profiles`, `rate_limits`, `roast_generations`, `roasts`, `roast_requests`, `comments`, `reports`, `user_blocks`, `votes`, `point_ledger`, `seasons`, `leaderboard_snapshots`, `battles`, `battle_participants`
  - `follows` (`{ followerId: 1, followingId: 1 }` unique, `{ followingId: 1, createdAt: -1 }`, `{ followerId: 1, createdAt: -1 }`)
  - `saved_roasts` (`{ userId: 1, roastId: 1 }` unique, `{ userId: 1, createdAt: -1 }`)
  - `notifications` (`{ recipientId: 1, isRead: 1, createdAt: -1 }`, `{ recipientId: 1, createdAt: -1 }`, `{ createdAt: 1 }`)

---

## AI integration status

- **Status:** Phase 3 text generator, Phase 6 1v1 battle pair generator (`OPENROUTER_MODEL`), and Phase 7 multimodal selfie vision roast generator (`OPENROUTER_VISION_MODEL`, verified `text+image->text` on `openai/gpt-4o-mini`) active via shared OpenRouter completion runner.

---

## Skills and plugins

- **Inspected / Applied:** `project-context-management`, `openrouter-ai-integration`, `roast-prompt-engineering`, `application-security-moderation`, `nextjs-fullstack-development`, `dark-ui-design-system`, and `testing-and-quality-assurance`.

---

## Files changed

### Phase 10 Added / Updated
- Created `src/lib/constants.ts`, `src/lib/site-url.ts`, `src/services/health.service.ts`, `src/app/api/health/route.ts`, `src/components/layout/route-error-fallback.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/(app)/error.tsx`, `src/app/(app)/loading.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/opengraph-image.tsx`
- Created `playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `tests/unit/phase10-hardening.test.ts`, `tests/integration/phase10-health-security-db.test.ts`
- Updated `next.config.ts`, `package.json`, `src/lib/api-response.ts`, `src/lib/auth.config.ts`, `src/lib/auth.ts`, `src/lib/cloudinary.ts`, `src/services/auth.service.ts`
- Updated `src/models/{report,profile,vote,leaderboard-snapshot}.model.ts`, `src/validators/{arena,profile,voting}.ts`, `src/components/features/moderation/report-block-actions.tsx`
- Updated `src/components/layout/{app-shell,session-slots}.tsx`, `src/app/layout.tsx`, `src/app/(marketing)/page.tsx`, `src/app/admin/moderation/page.tsx`, `src/app/(app)/{arena,battles,battles/[id],leaderboard,generate,roasts/[id],u/[username],arena/requests/[id]}/page.tsx`; removed unused `src/components/layout/phase-placeholder.tsx`
- Updated `Context.md`, `README.md`, `docs/{api,security,architecture}.md`.

---

## Testing and verification

- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm run lint` (`eslint`): **Passed** (0 errors, 0 warnings).
- `npm test` (`vitest run`, run outside sandbox for `mongodb-memory-server`): **Passed** — **18 test files, 57/57 tests passed** (`30` unit tests across 9 files, `27` MongoDB integration tests across 9 files; OpenRouter AI calls mocked in DB integration tests).
- `npm run test:live-ai` (`vitest run tests/live/openrouter-live.test.ts`, run outside sandbox): **Passed** — **1/1 live OpenRouter API test passed** (2.65s).
- `npm run build` (`next build`, run outside sandbox): **Passed** — **41/41** static, partial-prerender, and dynamic route entries compiled cleanly (`Proxy` active, `/api/health` dynamic, `/robots.txt` & `/sitemap.xml` & `/opengraph-image` prerendered).
- `npm run test:e2e` (`playwright test` via system Chrome against `next start -p 3100`, run outside sandbox): **Passed** — **4/4 E2E smoke suites passed (5.9s)** verifying dark-mode-only UI, CSP & HTTP security headers, public/error/404 routes with zero console/page errors, `/api/health`, `/robots.txt`, `/sitemap.xml`, `401` auth guards, `400 INVALID_JSON`, protected route redirects, and zero mobile viewport overflow.

---

## User feedback and decisions

- User issued `Continue from Context.md` after Phase 9 completion.

---

## Next exact steps

1. **Deployment Readiness & Maintenance:**
   - Supply production environment secrets (`MONGODB_URI`, `AUTH_SECRET`, `OPENROUTER_API_KEY`, Cloudinary credentials, `NEXT_PUBLIC_APP_URL`) in target hosting environment.
   - Verify `GET /api/health` returns `200 OK` post-deploy and keep `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e` green in CI.

---

## Continuation instructions

Phases 0–10 are complete. Future sessions extending post-MVP roadmap features should:
1. Read `Context.md` completely and inspect `git status -s && git log -n 5 --oneline`.
2. Preserve dark-mode-only design tokens, `src/lib/constants.ts` browser-safe enums, Next 16 `connection()` boundaries, server-derived identity checks, and test verification before committing further features.
