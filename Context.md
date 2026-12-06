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

- **Current Phase:** Phase 9 — Advanced & Future-Vision Experiences (**Complete**)
- **Overall Completion:** ~94% (Phases 0–9 complete: full social roast & battle platform including Roast Roulette, 4–8 participant Group Roast lobbies, offline PNG Shareable Roast & Battle Cards, and visibility-aware live voting updates).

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
- Extended `BattleModel` (`maxParticipants: 2..8`), `src/validators/battle.ts` (`roulette` & `group` creation, `start` action, mode filter `battleListQuerySchema`, `aiGroupBattleRoastsSchema`), `BattleRepository` (`transitionGroupToSubmissions`, `mode` filter, joined group battle lookup in `"mine"`), and `BattleParticipantRepository` (`deleteParticipant` rollback guard, `findJoinedBattleIds`).
- Created multi-player prompt builder `src/lib/ai/prompts/group-roast.ts` and exported `parseAiGroupBattleRoasts` + `generateGroupBattleRoastsFromOpenRouter` in `src/lib/ai/openrouter.ts`.
- Extended `src/services/battle.service.ts` for Roast Roulette rapid matching (`mode: "roulette"`), 4–8 player Group Roast capacity joining & host early-start (`acceptedCount >= 4`), synchronized group AI roast generation, and tie-safe multi-player `finalizeBattle`.
- Created [shareable-card-dialog.tsx](file:///Users/mdshahadathossain/Documents/AI%20Roast%20Battle%20/AI-Roast-Battle/src/components/features/social/shareable-card-dialog.tsx) (`1200x675` dark-mode PNG exporter + post/link copy) wired into `/roasts/[id]` (`RoastDetailView`) and `/battles/[id]` (`BattleDetailView`).
- Updated `BattlesHub` (`/battles`) with one-click **Roast Roulette** spin, 4-mode creation modal (including 4–8 seat selector), and Roulette/Group tabs, plus updated `BattleDetailView` (`/battles/[id]`) with visibility-aware 10s **Live Voting** auto-polling, Group Join/Start actions, and dynamic 2–8 contender grids.
- Added Vitest tests (`tests/unit/phase9-experiences.test.ts`, `tests/integration/phase9-battles-db.test.ts`).

---

## Current work

- Phase 9 verified cleanly across `typecheck`, `eslint`, and full Vitest unit + MongoMemoryServer suite (**16/16 files, 50/50 tests passed**); Next.js production build verified cleanly across all routes. Ready for **Phase 10 — Production Readiness & Polish** upon user confirmation.

---

## Pending work

- **Phase 10:** Production Readiness & Polish (database/API health check endpoint `/api/health`, SEO/metadata/robots/sitemap hygiene, Playwright E2E smoke suite covering core flows, end-to-end security/error-handling audit, and final production deployment verification).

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

### Phase 9 Added / Updated
- Updated `Context.md`, `README.md`, `docs/database-schema.md`
- Updated `src/models/battle.model.ts` (`maxParticipants`), `src/validators/battle.ts` (`roulette` & `group`, `start`, mode query filter, `aiGroupBattleRoastsSchema`)
- Created `src/lib/ai/prompts/group-roast.ts`; updated `src/lib/ai/openrouter.ts` (`parseAiGroupBattleRoasts`, `generateGroupBattleRoastsFromOpenRouter`)
- Updated `src/repositories/{battle,battle-participant}.repository.ts`, `src/services/battle.service.ts`, `src/app/api/battles/route.ts`, `src/app/(app)/battles/page.tsx`
- Created `src/components/features/social/shareable-card-dialog.tsx`; updated `src/components/features/arena/roast-detail-view.tsx` and `src/components/features/battles/{battles-hub,battle-detail-view}.tsx`
- Created `tests/unit/phase9-experiences.test.ts` and `tests/integration/phase9-battles-db.test.ts`.

---

## Testing and verification

- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm run lint` (`eslint`): **Passed** (0 errors, 0 warnings).
- `npm test` (`vitest run`, run outside sandbox for `mongodb-memory-server`): **Passed** — **16 test files, 50/50 tests passed** (`26` unit tests, `24` MongoDB integration tests covering Roast Roulette auto-pairing, 4–8 participant Group Roast capacity locking, blocked-user join prevention, host early-start at 4+, group AI roast generation, self-vote locking, and tie-safe multi-player finalization).
- `npm run build` (`next build`, run outside sandbox): **Passed** — 37 static/partial-prerender/dynamic route entries compiled cleanly (`Proxy` active).

---

## User feedback and decisions

- User issued `Continue from Context.md` after Phase 8 completion.

---

## Next exact steps

1. **Begin Phase 10 — Production Readiness & Polish:**
   - Add `/api/health` endpoint checking MongoDB ping connectivity, server env readiness, and AI/Cloudinary config status without leaking secrets.
   - Audit and enhance `src/app/robots.ts`, `src/app/sitemap.ts`, root metadata/OpenGraph tags, and loading/error boundaries (`error.tsx` / `not-found.tsx`).
   - Add Playwright E2E smoke test suite covering public routes, auth forms, dark-only visual direction (`html.dark`, no theme toggle), and API health contract.
   - Perform final codebase security, rate-limit, accessibility, and build verification sweep (`typecheck`, `lint`, `test`, `playwright`, `build`).

---

## Continuation instructions

When the user says **"Continue from Context.md"**:
1. Read `Context.md` completely and run `git status -s && git log -n 5 --oneline`.
2. Read `.agents/skills/project-context-management/SKILL.md`, `.agents/skills/application-security-moderation/SKILL.md`, `.agents/skills/nextjs-fullstack-development/SKILL.md`, and `.agents/skills/testing-and-quality-assurance/SKILL.md`.
3. Inspect `package.json`, `next.config.ts`, `src/app/layout.tsx`, and existing error/not-found routes before implementing Phase 10 production checks and Playwright E2E verification.
4. Execute **Phase 10 — Production Readiness & Polish**, then verify, finalize `Context.md`, commit & push, and deliver final release readiness summary.
