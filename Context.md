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

- **Current Phase:** Phase 7 — Image Uploads & Vision Roasting (**Complete**)
- **Overall Completion:** ~80% (Phases 0–7 complete: docs/skills, dark UI system, MongoDB/Auth.js/profiles/avatars, OpenRouter AI Roast Generator, Public Arena/comments/moderation, Fire/Mid/Trash voting + leaderboards, 1v1 Roast Battles, and Cloudinary Selfie Upload + OpenRouter Vision Roasting).

---

## Completed work

### Phases 0–4
- Planning/docs/skills, dark-only Next.js 16.5 design system, MongoDB/Auth.js/profiles/Cloudinary avatars, OpenRouter AI Roast Generator (`/generate`, `/api/roasts/*`, `test:live-ai`), and Public Arena/Hot-Seat/Comments/Reports/Blocks/Moderation (`/arena`, `/roasts/[id]`, `/admin/moderation`).

### Phase 5
- Centralized scoring rules, `Vote`, `PointLedger`, `Season`, `LeaderboardSnapshot`, Fire/Mid/Trash voting, `crowd_pleaser` badge, and All-Time/Seasonal `/leaderboard`.

### Phase 6
- 1v1 friend/random battles, `Battle`/`BattleParticipant`, paired OpenRouter AI roasts, community battle voting, atomic `finalizeBattle`, streaks/badges, and `/battles` UI.

### Phase 7
- Verified `OPENROUTER_VISION_MODEL` (`openai/gpt-4o-mini`) supports `text+image` input modality and `response_format` JSON schemas via OpenRouter `/api/v1/models`; added `verifyVisionModelCapability` and `generateVisionRoastBatchFromOpenRouter` in `src/lib/ai/openrouter.ts`.
- Created multimodal selfie prompt builder `src/lib/ai/prompts/vision-roast.ts` enforcing strict prohibitions against protected-attribute/age/medical/body-shaming inferences and isolating `<user_context>` captions.
- Extended `src/lib/cloudinary.ts` (`signUserImageUpload`, `signUserSelfieUpload`, `assertOwnedSelfieAsset`, `assertDeletableUserAsset`, `SELFIE_MAX_BYTES = 5 MB`, `c_limit,w_1024,h_1024`) and extracted shared client helper `src/lib/cloudinary-client.ts`.
- Updated `src/validators/profile.ts` (`uploadSignSchema` for `avatar` + `selfie`), `src/validators/roast.ts` (`generateVisionRoastSchema` requiring explicit `consentConfirmed: true`), `src/models/roast-generation.model.ts` (added `mediaAsset`), `src/repositories/{roast-generation,roast}.repository.ts`, and `src/services/roast.service.ts` (`generateVisionRoasts` with retention/ephemeral cleanup, vision-aware regeneration, `selfie_roast` saving, and `deleteOwnedUploadedAsset`).
- Extended `POST /api/uploads/sign` for `purpose: "selfie"`, created `POST /api/roasts/generate-vision` and ownership-enforced `DELETE /api/uploads/[publicId]`.
- Added Selfie Vision mode tab in `RoastGeneratorStudio` (`/generate`) with drag-free picker, signed Cloudinary upload preview, one-click Delete Photo, explicit consent + retention toggle, and rendered saved selfie roast images across Vault, `/arena`, and `/roasts/[id]`.
- Added Vitest tests (`tests/unit/vision-roast.test.ts`, `tests/integration/vision-roast-db.test.ts`).

---

## Current work

- Phase 7 verified cleanly across `typecheck`, `eslint`, Vitest unit + MongoMemoryServer integration tests, Next.js production build, and OpenRouter model capability verification. Ready for Phase 8 upon user confirmation.

---

## Pending work

- **Phase 8:** Social Features (Follow & Unfollow, Followers & Following paginated lists, Saved/Bookmarked Roasts `/saved`, Arena Loss Acceptance / Revenge Roast action, Battle Comments, Notifications feed `/notifications` + unread state, Daily Roast of the Day selection & display).
- **Phases 9–10:** Advanced Experiences (Roast Roulette, Group Roasts, Shareable Roast & Battle Cards, Live Voting polling/updates), Production Readiness & Security Hardening.

---

## Architecture decisions

1. **Write Unique Vote First, Mutate Counters Second:** `castVote` inserts `Vote` protected by unique index `{ voterId, targetType, targetId }` before incrementing `Roast` / `BattleParticipant` counters or recording `PointLedger`, preventing double-awards under concurrent POSTs without multi-document transactions.
2. **Atomic Zero-Floor Points Pipeline:** `ProfileRepository.applyPointsDelta` uses MongoDB pipeline updates (`$max: [0, { $add: [...] }]`) so negative `Trash` votes (`-2`) never create negative point balances.
3. **Seasonal Rankings Derived from `PointLedger`:** Active seasonal leaderboards aggregate `point_ledger` grouped by `(seasonId, userId)` joined with active `users` and `profiles`; completed seasons read archived `leaderboard_snapshots` when available.
4. **Atomic Conditional Battle Finalization (`voting_open -> finalizing -> finalized`):** `finalizeBattle` claims an exclusive `BattleModel` lock (with 60s stale recovery), inserts idempotent `PointLedger` records (`battle_finalize:<battleId>:<userId>` & `battle_streak:<battleId>:<userId>`), updates win/loss/draw stats/streaks/badges atomically, and resolves concurrent callers safely.
5. **Conditional Dual-Submit AI Trigger:** `submitBattleBio` records participant bios first, generates paired AI roasts only when both accepted fighters have `hasSubmitted: true`, stores each side's roast where `roastContent: null`, and transitions `awaiting_submissions -> voting_open` conditionally.
6. **Consent-First Vision Roasting & Ownership-Scoped Cloudinary Deletion:** Every selfie generation requires server-verified asset prefix ownership (`ai-roast-battle/selfies/<userId>/`), explicit `consentConfirmed: true`, immediate `destroyCloudinaryAsset` when `retainImage === false`, and `DELETE /api/uploads/[publicId]` prefix validation that also clears database `mediaAsset` references.

---

## Database status

- **Collections Implemented & Indexed:**
  - `users`, `profiles`, `rate_limits`, `roast_generations`, `roasts`, `roast_requests`, `comments`, `reports`, `user_blocks`, `votes`, `point_ledger`, `seasons`, `leaderboard_snapshots`
  - `battles` (`{ status: 1, votingEndsAt: 1 }`, `{ status: 1, createdAt: -1 }`, `{ challengerId: 1, createdAt: -1 }`, `{ opponentId: 1, status: 1 }`, `{ inviteCode: 1 }` sparse unique)
  - `battle_participants` (`{ battleId: 1, userId: 1 }` unique, `{ userId: 1, createdAt: -1 }`)

---

## AI integration status

- **Status:** Phase 3 text generator, Phase 6 1v1 battle pair generator (`OPENROUTER_MODEL`), and Phase 7 multimodal selfie vision roast generator (`OPENROUTER_VISION_MODEL`, verified `text+image->text` on `openai/gpt-4o-mini`) active via shared OpenRouter completion runner.

---

## Skills and plugins

- **Inspected / Applied:** `project-context-management`, `openrouter-ai-integration`, `roast-prompt-engineering`, `application-security-moderation`, `nextjs-fullstack-development`, `dark-ui-design-system`, and `testing-and-quality-assurance`.

---

## Files changed

### Phase 7 Added / Updated
- Updated `Context.md`, `README.md`, `docs/{database-schema,ai-system,security}.md`
- Updated `src/lib/cloudinary.ts` and created `src/lib/cloudinary-client.ts`; updated `src/components/features/profile/profile-editor.tsx`
- Created `src/lib/ai/prompts/vision-roast.ts`; updated `src/lib/ai/openrouter.ts` (`verifyVisionModelCapability`, `generateVisionRoastBatchFromOpenRouter`)
- Updated `src/validators/{profile,roast}.ts`, `src/models/roast-generation.model.ts`, `src/repositories/{roast-generation,roast}.repository.ts`, `src/services/roast.service.ts`
- Updated `src/app/api/uploads/sign/route.ts`; created `src/app/api/uploads/[publicId]/route.ts`, `src/app/api/roasts/generate-vision/route.ts`
- Updated `src/components/features/generator/roast-generator-studio.tsx`, `src/components/features/arena/{arena-board,roast-detail-view}.tsx`
- Created `tests/unit/vision-roast.test.ts`, `tests/integration/vision-roast-db.test.ts`.

---

## Testing and verification

- OpenRouter live model catalog check (`https://openrouter.ai/api/v1/models`): Verified `openai/gpt-4o-mini` supports `input_modalities: ["text", "image", "file"]` and `structured_outputs`.
- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm run lint` (`eslint`): **Passed** (0 errors, 0 warnings).
- `npm test` (`vitest run`, run outside sandbox for `mongodb-memory-server`): **Passed** — **12 test files, 39/39 tests passed** (`21` unit tests, `18` MongoDB integration tests including selfie asset ownership checks, explicit consent validation, ephemeral immediate Cloudinary cleanup, `selfie_roast` regeneration/saving, and `DELETE` asset detachment).
- `npm run build` (`next build`, run outside sandbox): **Passed** — 34 route entries compiled cleanly (`Proxy` active).

---

## User feedback and decisions

- User issued `Continue from Context.md` after Phase 6 completion.

---

## Next exact steps

1. **Begin Phase 8 — Social Features:**
   - Implement Mongoose models & indexes (`src/models/`) for `Follow` (`follows`: unique `{ followerId, followingId }`), `SavedRoast` (`saved_roasts`: unique `{ userId, roastId }`), and `Notification` (`notifications`: `{ recipientId, readAt, createdAt }`, `{ recipientId, createdAt }`).
   - Add Follow/Unfollow (`POST/DELETE /api/users/[id]/follow`) + paginated follower/following lists (`GET /api/users/[id]/followers`, `GET /api/users/[id]/following`) + follow button on `/u/[username]`.
   - Add Bookmark/Saved Roasts (`POST/DELETE /api/roasts/[id]/save`), wire `/saved` page cleanly, and update `saveCount` atomically.
   - Implement Arena Accept-Loss & Revenge Roast (`POST /api/arena/requests/[id]/revenge`, linked from `/arena/requests/[id]` & `roast-request.model.ts`).
   - Enable Battle Comments (`POST/GET /api/battles/[id]/comments` + UI inside `/battles/[id]`), Notifications (`/api/notifications` + `/notifications` feed + unread counter), and Daily Roast of the Day (`featuredDate` selection & highlight).
   - Write unit & MongoDB integration tests and verify `typecheck`, `lint`, `test`, and `build`.

---

## Continuation instructions

When the user says **"Continue from Context.md"**:
1. Read `Context.md` completely and run `git status -s && git log -n 5 --oneline`.
2. Read `.agents/skills/project-context-management/SKILL.md`, `.agents/skills/mongodb-architecture/SKILL.md`, `.agents/skills/application-security-moderation/SKILL.md`, `.agents/skills/roast-prompt-engineering/SKILL.md`, and `.agents/skills/testing-and-quality-assurance/SKILL.md`.
3. Inspect `src/repositories/{roast,arena,comment,battle}.repository.ts` and existing UI stubs at `src/app/(app)/saved/page.tsx` and `src/app/(app)/notifications/page.tsx` before implementing Phase 8.
4. Execute **Phase 8 — Social Features** starting at step 1 of **Next exact steps**, then verify, update `Context.md`, and stop for review.
