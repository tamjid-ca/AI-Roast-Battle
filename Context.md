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

- **Current Phase:** Phase 5 — Voting and Leaderboard (**Complete**)
- **Overall Completion:** ~63% (Phases 0–5 complete: docs/skills, dark UI system, MongoDB/Auth.js/profiles/avatars, OpenRouter AI Roast Generator, Public Arena/comments/moderation, and Fire/Mid/Trash voting + All-Time & Seasonal leaderboards).

---

## Completed work

### Phases 0–4
- Planning/docs/skills, dark-only Next.js 16.5 design system, MongoDB/Auth.js/profiles/Cloudinary avatars, OpenRouter AI Roast Generator (`/generate`, `/api/roasts/*`, `test:live-ai`), and Public Arena/Hot-Seat/Comments/Reports/Blocks/Moderation (`/arena`, `/roasts/[id]`, `/admin/moderation`).

### Phase 5
- Updated centralized scoring constants (`src/lib/scoring.ts` with `BADGE_THRESHOLDS.crowdPleaserFireVotes = 25`) and added `src/validators/voting.ts`.
- Implemented Mongoose models & indexes for `Vote` (`votes`, unique `{ voterId, targetType, targetId }`), `PointLedger` (`point_ledger`, unique `{ idempotencyKey }`), `Season` (`seasons`, unique `{ slug }`), and `LeaderboardSnapshot` (`leaderboard_snapshots`, one doc per ranked user per snapshot).
- Implemented `VoteRepository`, `PointLedgerRepository`, `SeasonRepository` (`getOrEnsureActiveSeason`), and `LeaderboardRepository` (MongoDB `$lookup` + `$facet` aggregation pipelines for All-Time & Seasonal `PointLedger` rankings excluding non-active users, plus snapshot read/write).
- Extended `ProfileRepository` (`applyPointsDelta` using MongoDB aggregation pipeline update for atomic `>= 0` point flooring + rank/title/badge sync) and `RoastRepository` (`applyVoteReaction`).
- Implemented `vote.service.ts` (rate limit, public visibility check, self-vote prevention, mutual block check, write-unique-`Vote`-first concurrency safety, idempotent `PointLedger`, `crowd_pleaser` badge at 25 Fire votes) and `leaderboard.service.ts` (`getLeaderboard`, `saveSeasonSnapshot`), and hydrated `viewerReaction` in batch in `arena.service.ts`.
- Added Route Handlers `/api/votes` (`POST`) and `/api/leaderboard` (`GET`).
- Built reusable interactive `RoastReactionBar` (`src/components/features/arena/roast-reaction-bar.tsx`) wired into `/arena`, `/arena/requests/[id]`, and `/roasts/[id]`, plus `/leaderboard` (`LeaderboardBoard` with All-Time & Seasonal tabs, Top 3 podium, standings table, pagination, and scoring rules footer).
- Added Vitest tests (`tests/unit/voting-scoring.test.ts`, `tests/integration/voting-leaderboard-db.test.ts`).

---

## Current work

- Phase 5 verified cleanly across strict TypeScript, ESLint, Vitest unit + concurrency MongoMemoryServer integration tests, and Next.js production build. Ready for Phase 6 upon user confirmation.

---

## Pending work

- **Phase 6:** One-versus-One Battles (`Battle` & `BattleParticipant` models/indexes, friend challenges & random opponent matchmaking, accept/decline invitations, participant bio/profile submission, AI-assisted battle roasts via OpenRouter, 24-hour configurable community voting via `Vote`, atomic conditional `findOneAndUpdate` finalization `voting_open -> finalizing -> finalized`, idempotent winner/streak/draw/participation `PointLedger` awards, battle discovery & detail/voting UI at `/battles` and `/battles/[id]`).
- **Phases 7–10:** Selfie Vision Roasting, Social Features, Advanced Experiences, Production Readiness.

---

## Architecture decisions

1. **Write Unique Vote First, Mutate Counters Second:** `castVote` inserts `Vote` protected by unique index `{ voterId, targetType, targetId }` before incrementing `Roast` counters or recording `PointLedger`, preventing double-awards under concurrent POSTs without multi-document transactions.
2. **Atomic Zero-Floor Points Pipeline:** `ProfileRepository.applyPointsDelta` uses MongoDB pipeline updates (`$max: [0, { $add: [...] }]`) so negative `Trash` votes (`-2`) never create negative point balances.
3. **Seasonal Rankings Derived from `PointLedger`:** Active seasonal leaderboards aggregate `point_ledger` grouped by `(seasonId, userId)` joined with active `users` and `profiles`; completed seasons read archived `leaderboard_snapshots` when available.
4. **React 19 State Derivation in `RoastReactionBar`:** Avoided `useEffect` state sync by tracking local vote results keyed on `roastId` (compliant with React 19 ESLint `react-hooks/set-state-in-effect`).

---

## Database status

- **Collections Implemented & Indexed:**
  - `users`, `profiles`, `rate_limits`, `roast_generations`, `roasts`, `roast_requests`, `comments`, `reports`, `user_blocks`
  - `votes` (`{ voterId: 1, targetType: 1, targetId: 1 }` unique, `{ targetType: 1, targetId: 1, createdAt: -1 }`)
  - `point_ledger` (`{ idempotencyKey: 1 }` unique, `{ userId: 1, createdAt: -1 }`, `{ seasonId: 1, userId: 1 }`)
  - `seasons` (`{ slug: 1 }` unique, `{ status: 1, startsAt: -1 }`)
  - `leaderboard_snapshots` (`{ scope: 1, seasonId: 1, snapshotKey: 1, rank: 1 }`, `{ scope: 1, seasonId: 1, snapshotKey: 1, userId: 1 }` unique)

---

## AI integration status

- **Status:** Phase 3 OpenRouter text generator active and verified (`npm run test:live-ai`). Phase 6 will add 1v1 battle prompt builders in `src/lib/ai/prompts/`.

---

## Skills and plugins

- **Inspected / Applied:** `project-context-management`, `mongodb-architecture`, `application-security-moderation`, `nextjs-fullstack-development`, `dark-ui-design-system`, `testing-and-quality-assurance`, and `ponytail`.

---

## Files changed

### Phase 5 Added / Updated
- Updated `README.md`, `Context.md`, `src/lib/scoring.ts`
- Created `src/models/{vote,point-ledger,season,leaderboard-snapshot}.model.ts`
- Created `src/validators/voting.ts`
- Created `src/repositories/{vote,point-ledger,season,leaderboard}.repository.ts`; updated `src/repositories/{profile,roast}.repository.ts`
- Created `src/services/{vote,leaderboard}.service.ts`; updated `src/services/arena.service.ts`
- Created `src/app/api/votes/route.ts`, `src/app/api/leaderboard/route.ts`
- Created `src/components/features/arena/roast-reaction-bar.tsx`, `src/components/features/leaderboard/leaderboard-board.tsx`
- Updated `src/components/features/arena/{arena-board,roast-detail-view}.tsx`, `src/app/(app)/arena/requests/[id]/page.tsx`, `src/app/(app)/leaderboard/page.tsx`
- Created `tests/unit/voting-scoring.test.ts`, `tests/integration/voting-leaderboard-db.test.ts`.

---

## Testing and verification

- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm run lint` (`eslint`): **Passed** (0 errors, 0 warnings).
- `npm test` (`vitest run`, run outside sandbox for `mongodb-memory-server`): **Passed** — **8 test files, 26/26 tests passed** (`14` unit tests, `12` MongoDB integration tests including concurrent duplicate-vote race, `PointLedger` idempotency, point floor, `crowd_pleaser` badge, and All-Time/Seasonal/Archived leaderboards).
- `npm run build` (`next build`, run outside sandbox): **Passed** — all routes and API handlers compiled cleanly (`Proxy` active).

---

## User feedback and decisions

- User issued `Continue from Context.md` after Phase 4 completion.

---

## Next exact steps

1. **Begin Phase 6 — One-versus-One Battles** (after reading `mongodb-architecture`, `openrouter-ai-integration`, `roast-prompt-engineering`, `application-security-moderation`, and `testing-and-quality-assurance` skills):
   - Implement Mongoose models & indexes (`src/models/`) for `Battle` (`battles`: `mode`, `challengerId`, `opponentId`, `inviteCode`, `topicOrPrompt`, `intensity`, `style`, `status`, `votingDurationHours` default 24, `acceptanceExpiresAt`, `votingEndsAt`, `winnerUserId`, `isDraw`, `totalVotes`, `seasonId`) and `BattleParticipant` (`battle_participants`: unique `{ battleId, userId }`, `inviteStatus`, `submittedBio`, `useProfileInfo`, `roastContent`, `voteCounts`, `pointsAwarded`, `result`).
   - Add AI battle roast prompt builder (`src/lib/ai/prompts/battle-roast.ts`) generating custom roasts for both participants when both submissions are ready.
   - Implement `BattleRepository`, `BattleParticipantRepository`, and `BattleService`:
     - Friend challenges (by username or invite link) and random matchmaking (`allowRandomBattles` & `allowFriendChallenges` privacy + block checks).
     - Explicit server-validated state transitions (`pending_acceptance -> awaiting_submissions -> voting_open -> finalizing -> finalized`) using atomic conditional `findOneAndUpdate`.
     - Battle voting via `POST /api/votes` (`targetType: "battle"`, `votedParticipantUserId`, preventing participants from voting in their own battle and preventing duplicate votes via `Vote` unique index).
     - Idempotent finalization awarding winner (`+50 + streak bonus`), draw (`+20`), participation (`+10`), updating `battleWins`/`battleLosses`/`battleDraws`/`currentStreak`/`bestStreak`, rank tiers, and badges (`battle_tested`, `hot_streak_3`, `hot_streak_5`).
   - Implement Route Handlers (`/api/battles`, `/api/battles/[id]`, `/api/battles/[id]/respond`, `/api/battles/[id]/submit`, `/api/battles/[id]/finalize`) and UI pages (`/battles` discovery/creation & `/battles/[id]` live arena/voting/results).
   - Write Vitest unit & MongoMemoryServer tests for state transitions, concurrent battle finalization lock, battle voting integrity, and point/streak calculations, then verify `typecheck`, `lint`, `test`, and `build`.

---

## Continuation instructions

When the user says **"Continue from Context.md"**:
1. Read `Context.md` completely and run `git status -s && git log -n 5 --oneline`.
2. Read `.agents/skills/project-context-management/SKILL.md`, `.agents/skills/mongodb-architecture/SKILL.md`, `.agents/skills/openrouter-ai-integration/SKILL.md`, `.agents/skills/application-security-moderation/SKILL.md`, and `.agents/skills/testing-and-quality-assurance/SKILL.md`.
3. Inspect `src/models/vote.model.ts`, `src/services/vote.service.ts`, and `src/lib/scoring.ts` to extend voting (`targetType: "battle"`) and battle awards cleanly.
4. Execute **Phase 6 — One-versus-One Battles** starting at step 1 of **Next exact steps**, then verify, update `Context.md`, and stop for review.
