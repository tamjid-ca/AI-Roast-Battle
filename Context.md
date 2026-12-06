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

- **Current Phase:** Phase 6 — One-versus-One Battles (**Complete**)
- **Overall Completion:** ~72% (Phases 0–6 complete: docs/skills, dark UI system, MongoDB/Auth.js/profiles/avatars, OpenRouter AI Roast Generator, Public Arena/comments/moderation, Fire/Mid/Trash voting + leaderboards, and 1v1 Roast Battles with AI matchup generation, battle voting, and atomic finalization).

---

## Completed work

### Phases 0–4
- Planning/docs/skills, dark-only Next.js 16.5 design system, MongoDB/Auth.js/profiles/Cloudinary avatars, OpenRouter AI Roast Generator (`/generate`, `/api/roasts/*`, `test:live-ai`), and Public Arena/Hot-Seat/Comments/Reports/Blocks/Moderation (`/arena`, `/roasts/[id]`, `/admin/moderation`).

### Phase 5
- Centralized scoring rules, `Vote`, `PointLedger`, `Season`, `LeaderboardSnapshot`, Fire/Mid/Trash voting, `crowd_pleaser` badge, and All-Time/Seasonal `/leaderboard`.

### Phase 6
- Extended centralized scoring (`src/lib/scoring.ts`) with `BATTLE_VOTE_WEIGHTS`, `BATTLE_DEFAULTS`, `BATTLE_BADGES`, `computeBattleWinAward`, and `resolveBattleBadges`; created `src/validators/battle.ts` and updated `src/validators/voting.ts` (`votedParticipantUserId` required for battle votes).
- Created `Battle` (`battles`: `mode`, `challengerId`, `opponentId`, sparse unique `inviteCode`, `topicOrPrompt`, `intensity`, `style`, `status`, `votingDurationHours`, `acceptanceExpiresAt`, `votingEndsAt`, `finalizationStartedAt`, `winnerUserId`, `isDraw`, `totalVotes`, `seasonId`) and `BattleParticipant` (`battle_participants`: unique `{ battleId, userId }`, `inviteStatus`, `submittedBio`, `useProfileInfo`, `hasSubmitted`, `roastAngle`, `roastContent`, `voteCounts`, `battleVoteScore`, `pointsAwarded`, `result`) models and indexes.
- Added `src/lib/ai/prompts/battle-roast.ts` and shared structured OpenRouter completion runner (`executeOpenRouterStructuredCompletion`, `parseAiBattleRoastPair`, `generateBattleRoastsFromOpenRouter`) in `src/lib/ai/openrouter.ts`.
- Implemented `BattleRepository`, `BattleParticipantRepository`, extended `VoteRepository` (`findViewerBattleVotesMap`) & `ProfileRepository` (`isUserActive`, `findRandomEligibleOpponent`, `incrementBattleWinStreak`, `recordBattleLossOrDraw`), built `src/services/battle.service.ts` (friend/invite-code & random matchmaking, privacy/block checks, accept/decline transitions, paired AI generation on dual submission, lazy expiration/finalization, concurrent-safe `finalizeBattle`), and extended `src/services/vote.service.ts` for `"battle"` voting (preventing participant self-votes and duplicate votes).
- Built Route Handlers `/api/battles`, `/api/battles/[id]`, `/api/battles/[id]/respond`, `/api/battles/[id]/submit`, `/api/battles/[id]/finalize` and responsive dark UI at `/battles` (`BattlesHub`) and `/battles/[id]` (`BattleDetailView`).
- Added Vitest tests (`tests/unit/battle-scoring.test.ts`, `tests/integration/battles-db.test.ts`).

---

## Current work

- Phase 6 verified cleanly across `typecheck`, `eslint`, Vitest unit + concurrency MongoMemoryServer integration tests, and Next.js production build. Scrubbed legacy secret commit in git history (`e0867ad`) and pushed clean `main` to `origin/main`. Ready for Phase 7 upon user confirmation.

---

## Pending work

- **Phase 7:** Image Uploads & Vision Roasting (`POST /api/roasts/generate-vision`, `DELETE /api/uploads/[publicId]`, Cloudinary selfie signing/validation/cleanup, OpenRouter vision capability validation against `OPENROUTER_VISION_MODEL`, vision roast prompt builder, explicit consent + retention controls, selfie roast studio tab, and safety moderation).
- **Phases 8–10:** Social Features (follow/unfollow, saved roasts, revenge roast, battle comments, notifications, daily roast), Advanced Experiences (Roast Roulette, Group Battles, shareable cards, live voting), Production Readiness.

---

## Architecture decisions

1. **Write Unique Vote First, Mutate Counters Second:** `castVote` inserts `Vote` protected by unique index `{ voterId, targetType, targetId }` before incrementing `Roast` / `BattleParticipant` counters or recording `PointLedger`, preventing double-awards under concurrent POSTs without multi-document transactions.
2. **Atomic Zero-Floor Points Pipeline:** `ProfileRepository.applyPointsDelta` uses MongoDB pipeline updates (`$max: [0, { $add: [...] }]`) so negative `Trash` votes (`-2`) never create negative point balances.
3. **Seasonal Rankings Derived from `PointLedger`:** Active seasonal leaderboards aggregate `point_ledger` grouped by `(seasonId, userId)` joined with active `users` and `profiles`; completed seasons read archived `leaderboard_snapshots` when available.
4. **Atomic Conditional Battle Finalization (`voting_open -> finalizing -> finalized`):** `finalizeBattle` claims an exclusive `BattleModel` lock (with 60s stale recovery), inserts idempotent `PointLedger` records (`battle_finalize:<battleId>:<userId>` & `battle_streak:<battleId>:<userId>`), updates win/loss/draw stats/streaks/badges atomically, and resolves concurrent callers safely.
5. **Conditional Dual-Submit AI Trigger:** `submitBattleBio` records participant bios first, generates paired AI roasts only when both accepted fighters have `hasSubmitted: true`, stores each side's roast where `roastContent: null`, and transitions `awaiting_submissions -> voting_open` conditionally.

---

## Database status

- **Collections Implemented & Indexed:**
  - `users`, `profiles`, `rate_limits`, `roast_generations`, `roasts`, `roast_requests`, `comments`, `reports`, `user_blocks`, `votes`, `point_ledger`, `seasons`, `leaderboard_snapshots`
  - `battles` (`{ status: 1, votingEndsAt: 1 }`, `{ status: 1, createdAt: -1 }`, `{ challengerId: 1, createdAt: -1 }`, `{ opponentId: 1, status: 1 }`, `{ inviteCode: 1 }` sparse unique)
  - `battle_participants` (`{ battleId: 1, userId: 1 }` unique, `{ userId: 1, createdAt: -1 }`)

---

## AI integration status

- **Status:** Phase 3 text generator and Phase 6 1v1 paired battle roast generator active via OpenRouter (`OPENROUTER_MODEL`) with shared structured JSON completion helper. Phase 7 will add Cloudinary selfie vision roasting via `OPENROUTER_VISION_MODEL`.

---

## Skills and plugins

- **Inspected / Applied:** `project-context-management`, `mongodb-architecture`, `openrouter-ai-integration`, `roast-prompt-engineering`, `application-security-moderation`, `nextjs-fullstack-development`, `dark-ui-design-system`, and `testing-and-quality-assurance`.

---

## Files changed

### Phase 6 Added / Updated
- Updated `Context.md`, `README.md`, `src/lib/scoring.ts`, `src/lib/ai/prompts/text-roast.ts`, `src/lib/ai/openrouter.ts`, `src/validators/voting.ts`
- Created `src/models/{battle,battle-participant}.model.ts`, `src/validators/battle.ts`, `src/lib/ai/prompts/battle-roast.ts`
- Created `src/repositories/{battle,battle-participant}.repository.ts`; updated `src/repositories/{vote,profile}.repository.ts`
- Created `src/services/battle.service.ts`; extended `src/services/vote.service.ts` for `"battle"` votes
- Created `src/app/api/battles/route.ts` and `src/app/api/battles/[id]/{route,respond/route,submit/route,finalize/route}.ts`
- Created `src/components/features/battles/{battle-shared,battles-hub,battle-detail-view}.tsx` and `src/app/(app)/battles/[id]/page.tsx`; updated `src/app/(app)/battles/page.tsx`
- Created `tests/unit/battle-scoring.test.ts` and `tests/integration/battles-db.test.ts`.

---

## Testing and verification

- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm run lint` (`eslint`): **Passed** (0 errors, 0 warnings).
- `npm test` (`vitest run`, run outside sandbox for `mongodb-memory-server`): **Passed** — **10 test files, 32/32 tests passed** (`17` unit tests, `15` MongoDB integration tests including friend/random matchmaking, invite codes, privacy/block checks, paired AI battle roast triggering, battle voting locks, concurrent `finalizeBattle` idempotency, streak bonuses, and `battle_tested` / `hot_streak_3` badges).
- `npm run build` (`next build`, run outside sandbox): **Passed** — 33 static/dynamic route entries compiled cleanly (`Proxy` active).

---

## User feedback and decisions

- User issued `Continue from Context.md also push it to the git repo resolve the conflict`; resolved GitHub push protection conflict by scrubbing historical `.env.example` leak in commit `e0867ad` while keeping working tree unchanged and pushing `main` cleanly to `origin/main`.

---

## Next exact steps

1. **Begin Phase 7 — Image Uploads & Vision Roasting:**
   - Verify OpenRouter vision model compatibility and configure `OPENROUTER_VISION_MODEL` handling in `src/lib/ai/openrouter.ts` (`verifyVisionModelSupport` / multimodal message formatting with image URL).
   - Add `src/lib/ai/prompts/vision-roast.ts` (playful outfit/vibe/background roasting boundaries; prohibit inferred protected traits, medical/age/body-shaming inferences).
   - Extend Cloudinary signed upload route (`POST /api/uploads/sign` for `selfie` preset under `roast-battle/selfies/<userId>`) and add `DELETE /api/uploads/[publicId]` ownership-verified Cloudinary deletion route.
   - Implement `POST /api/roasts/generate-vision` requiring explicit consent checkbox, storing `mediaAsset` metadata + retention expiration, rate-limiting, safety screening, and UI tab/flow in `/generate`.
   - Write unit & mocked vision DB integration tests and verify `typecheck`, `lint`, `test`, and `build`.

---

## Continuation instructions

When the user says **"Continue from Context.md"**:
1. Read `Context.md` completely and run `git status -s && git log -n 5 --oneline`.
2. Read `.agents/skills/project-context-management/SKILL.md`, `.agents/skills/openrouter-ai-integration/SKILL.md`, `.agents/skills/roast-prompt-engineering/SKILL.md`, `.agents/skills/application-security-moderation/SKILL.md`, and `.agents/skills/testing-and-quality-assurance/SKILL.md`.
3. Inspect `src/lib/cloudinary.ts`, `src/app/api/uploads/sign/route.ts`, `src/lib/ai/openrouter.ts`, and `src/services/roast.service.ts` before adding selfie upload & vision generation support.
4. Execute **Phase 7 — Image Uploads & Vision Roasting** starting at step 1 of **Next exact steps**, then verify, update `Context.md`, and stop for review.
