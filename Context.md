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

- **Current Phase:** Phase 8 — Social Features (**Complete**)
- **Overall Completion:** ~88% (Phases 0–8 complete: docs/skills, dark UI system, MongoDB/Auth.js/profiles/avatars, OpenRouter AI Roast Generator, Public Arena/comments/moderation, Fire/Mid/Trash voting + leaderboards, 1v1 Roast Battles, Cloudinary Selfie Upload + OpenRouter Vision Roasting, and full Social Features).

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
- Created `Follow` (`follows`: unique `{ followerId, followingId }`, `{ followingId, createdAt }`, `{ followerId, createdAt }`), `SavedRoast` (`saved_roasts`: unique `{ userId, roastId }`, `{ userId, createdAt }`), and `Notification` (`notifications`: `{ recipientId, isRead, createdAt }`, `{ recipientId, createdAt }`) models and indexes plus `src/validators/social.ts`.
- Implemented `FollowRepository`, `SavedRoastRepository`, `NotificationRepository`, and extended `RoastRepository` (`createRevengeRoast`, `findByIds`, `adjustSaveCount` floored `>= 0`, `findOrPickRoastOfTheDay`), `RoastRequestRepository` (`markLossAccepted`, `markRevengePosted`), and `BattleRepository` (`incrementCommentCount`).
- Built `follow.service.ts`, `saved-roast.service.ts`, `notification.service.ts`, unlocked `followers_only` profiles for active followers + hydrated social counts in `profile.service.ts`, added Hot Seat `respondToArenaRequestOutcome` (`accept_loss` / `revenge_roast`), `getDailyRoastOfTheDay`, and `viewerSaved` hydration in `arena.service.ts`, added `listCommentsForBattle` / `addCommentToBattle` in `comment.service.ts`, and wired non-blocking notifications across follows, roast/battle comments, arena roasts, revenge roasts, and 1v1 battle lifecycle events.
- Added API routes: `POST/DELETE /api/users/[id]/follow`, `GET /api/users/[id]/followers`, `GET /api/users/[id]/following`, `POST/DELETE /api/roasts/[id]/save`, `GET /api/roasts/saved`, `POST /api/arena/requests/[id]/revenge`, `GET /api/arena/roast-of-the-day`, `GET/POST /api/battles/[id]/comments`, and `GET/PATCH /api/notifications`.
- Built/updated UI components & pages: `SaveRoastButton`, `FollowActions` (follow toggle + paginated follower/following modal), `HotSeatRevengePanel`, `DailyRoastSpotlight`, Battle Comments thread inside `BattleDetailView`, `SavedRoastsBoard` (`/saved`), `NotificationsBoard` (`/notifications`), and unread alert badge in `session-slots.tsx`.
- Added Vitest unit & MongoMemoryServer integration tests (`tests/unit/social-features.test.ts`, `tests/integration/social-features-db.test.ts`).

---

## Current work

- Phase 8 verified cleanly across `typecheck`, `eslint`, Vitest unit + MongoMemoryServer integration tests, and Next.js production build. Ready for Phase 9 upon user confirmation.

---

## Pending work

- **Phase 9:** Advanced & Future-Vision Experiences (Roast Roulette matching queue/session flow, Group Roast battles with 4–8 participants cleanly modeled via `Battle` + `BattleParticipant`, Shareable Roast & Battle Card export/render experience, and live-voting polling/status refresh).
- **Phase 10:** Production Readiness & Polish (structured health check, SEO metadata/OG, Playwright E2E smoke tests, final security & accessibility audit, deployment verification).

---

## Architecture decisions

1. **Write Unique Vote First, Mutate Counters Second:** `castVote` inserts `Vote` protected by unique index `{ voterId, targetType, targetId }` before incrementing `Roast` / `BattleParticipant` counters or recording `PointLedger`, preventing double-awards under concurrent POSTs without multi-document transactions.
2. **Atomic Zero-Floor Points Pipeline:** `ProfileRepository.applyPointsDelta` and `RoastRepository.adjustSaveCount` use MongoDB pipeline updates (`$max: [0, ...]`) so counters never dip below `0`.
3. **Seasonal Rankings Derived from `PointLedger`:** Active seasonal leaderboards aggregate `point_ledger` grouped by `(seasonId, userId)` joined with active `users` and `profiles`; completed seasons read archived `leaderboard_snapshots` when available.
4. **Atomic Conditional Battle Finalization (`voting_open -> finalizing -> finalized`):** `finalizeBattle` claims an exclusive `BattleModel` lock (with 60s stale recovery), inserts idempotent `PointLedger` records (`battle_finalize:<battleId>:<userId>` & `battle_streak:<battleId>:<userId>`), updates win/loss/draw stats/streaks/badges atomically, and resolves concurrent callers safely.
5. **Conditional Dual-Submit AI Trigger:** `submitBattleBio` records participant bios first, generates paired AI roasts only when both accepted fighters have `hasSubmitted: true`, stores each side's roast where `roastContent: null`, and transitions `awaiting_submissions -> voting_open` conditionally.
6. **Consent-First Vision Roasting & Ownership-Scoped Cloudinary Deletion:** Every selfie generation requires server-verified asset prefix ownership (`ai-roast-battle/selfies/<userId>/`), explicit `consentConfirmed: true`, immediate `destroyCloudinaryAsset` when `retainImage === false`, and `DELETE /api/uploads/[publicId]` prefix validation that also clears database `mediaAsset` references.
7. **Idempotent Social Edges & Non-Blocking Alert Dispatch:** Duplicate follows (`follows`) and bookmarks (`saved_roasts`) resolve cleanly via `E11000` handling without double-counting `saveCount` or spamming duplicate notifications; notifications enforce mutual block checks and `actorId !== recipientId` inside `dispatchNotificationSafely`.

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

### Phase 8 Added / Updated
- Updated `Context.md`, `README.md`, `docs/api.md`
- Created `src/models/{follow,saved-roast,notification}.model.ts` and `src/validators/social.ts`
- Created `src/repositories/{follow,saved-roast,notification}.repository.ts`; updated `src/repositories/{roast,roast-request,battle}.repository.ts`
- Created `src/services/{follow,saved-roast,notification}.service.ts`; updated `src/services/{profile,arena,comment,battle}.service.ts`
- Created API routes: `src/app/api/users/[id]/{follow,followers,following}/route.ts`, `src/app/api/roasts/{[id]/save,saved}/route.ts`, `src/app/api/arena/{requests/[id]/revenge,roast-of-the-day}/route.ts`, `src/app/api/battles/[id]/comments/route.ts`, `src/app/api/notifications/route.ts`
- Created UI components: `src/components/features/roasts/save-roast-button.tsx`, `src/components/features/profile/follow-actions.tsx`, `src/components/features/arena/{hot-seat-revenge-panel,daily-roast-spotlight}.tsx`, `src/components/features/social/{saved-roasts-board,notifications-board}.tsx`
- Updated UI pages & components: `src/app/(app)/{saved,notifications,arena,arena/requests/[id],battles/[id],profile,u/[username]}/page.tsx`, `src/components/features/{profile/profile-view,arena/arena-board,arena/roast-detail-view,battles/battle-detail-view}.tsx`, `src/components/layout/session-slots.tsx`
- Created `tests/unit/social-features.test.ts` and `tests/integration/social-features-db.test.ts`.

---

## Testing and verification

- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm run lint` (`eslint`): **Passed** (0 errors, 0 warnings).
- `npm test` (`vitest run`, run outside sandbox for `mongodb-memory-server`): **Passed** — **14 test files, 45/45 tests passed** (`24` unit tests, `21` MongoDB integration tests including follow/unfollow, `followers_only` unlock, saved roast bookmark deduplication + `saveCount`, OP accept-loss & Revenge Roast, Battle Comments, Daily Roast of the Day selection, and unread notification tracking).
- `npm run build` (`next build`, run outside sandbox): **Passed** — 37 route entries compiled cleanly (`Proxy` active).

---

## User feedback and decisions

- User issued `Continue from Context.md` after Phase 7 completion.

---

## Next exact steps

1. **Begin Phase 9 — Advanced & Future-Vision Experiences:**
   - Implement **Roast Roulette** (quick-draw surprise matchup pairing & AI rapid roast flow using `Battle.mode = "roulette"`).
   - Implement **Group Roast Battles** (4–8 participant lobbies reusing `Battle.mode = "group"` and `BattleParticipant` + ranked multi-way community voting and proportional/podium point distribution).
   - Build **Shareable Roast & Battle Cards** (clean dark-mode canvas/SVG card exporter or downloadable/copyable rich share card component on `/roasts/[id]` & `/battles/[id]`).
   - Add **Live Voting refresh** (lightweight polling/visibility-aware auto-refresh on active `voting_open` battle rooms).
   - Write unit & MongoMemoryServer integration tests and verify `typecheck`, `lint`, `test`, and `build`.

---

## Continuation instructions

When the user says **"Continue from Context.md"**:
1. Read `Context.md` completely and run `git status -s && git log -n 5 --oneline`.
2. Read `.agents/skills/project-context-management/SKILL.md`, `.agents/skills/mongodb-architecture/SKILL.md`, `.agents/skills/roast-prompt-engineering/SKILL.md`, `.agents/skills/dark-ui-design-system/SKILL.md`, and `.agents/skills/testing-and-quality-assurance/SKILL.md`.
3. Inspect `src/models/{battle,battle-participant}.model.ts`, `src/services/battle.service.ts`, and `src/components/features/battles/battle-detail-view.tsx` before expanding `Battle` modes (`roulette`, `group`) and shareable battle cards.
4. Execute **Phase 9 — Advanced & Future-Vision Experiences** starting at step 1 of **Next exact steps**, then verify, update `Context.md`, and stop for review.
