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
- **Authentication:** Auth.js (NextAuth v5 beta) with `@auth/mongodb-adapter`, Credentials + optional Google OAuth, `session: { strategy: "jwt" }`, plus DB-verified authorization (`requireActiveSession()`).
- **Media Storage:** Cloudinary (server-signed uploads scoped to `session.user.id`, strict validation, server-side `destroy` on deletion/replacement).
- **MVP Infrastructure Boundary:** No Redis, WebSockets, Pusher, or background worker queues in MVP unless a later phase requires them.

---

## Current project status

- **Current Phase:** Phase 2 — MongoDB, Authentication, and Profiles (**Complete**)
- **Overall Completion:** ~30% (Phases 0–2 complete: planning/docs, dark-mode UI foundation, MongoDB singletons/models/indexes, Auth.js v5, registration/sign-in, profile & privacy management, Cloudinary avatar signing/cleanup, and Vitest unit + MongoMemoryServer integration tests).

---

## Completed work

### Phase 0
- Workspace discovery, official docs research, architecture/DB/AI/security/roadmap docs, `.env.example`, `.gitignore`, `README.md`, 8 custom `.agents/skills/*`, and `Context.md`.

### Phase 1
- Next.js `16.5.0` App Router, strict TypeScript, Tailwind v4 dark-only Obsidian & Ember palette, shadcn/ui primitives, `AppShell`, landing page (`/`), and Phase-labelled shell routes.

### Phase 2
- Sanitized `.env.example` (moved user-provided OpenRouter/Cloudinary keys into gitignored `.env.local` and generated a cryptographic `AUTH_SECRET` in `.env.local`).
- Implemented server environment validation (`src/lib/env.ts`), cached Mongoose pool (`src/lib/db/mongoose.ts`), cached native `MongoClient` promise (`src/lib/db/mongo-client.ts`), and consistent API error/response helpers (`src/lib/api-response.ts`).
- Implemented centralized scoring constants & rank tier helpers (`src/lib/scoring.ts`) and Mongoose models + indexes for `User`, `Profile`, and `RateLimit` (`src/models/*`), plus atomic MongoDB TTL rate limiter (`src/lib/rate-limit.ts`).
- Implemented Auth.js v5 split Edge/Node configuration (`src/lib/auth.config.ts`, `src/lib/auth.ts`, `src/types/next-auth.d.ts`), DB-checked session guards (`src/lib/auth-guards.ts`), Next.js 16 route protection (`src/proxy.ts`), `POST /api/auth/register`, and live `/sign-in` + `/sign-up` forms (`AuthForm`).
- Implemented `UserRepository`, `ProfileRepository`, `auth.service.ts`, `profile.service.ts`, `src/lib/cloudinary.ts` (user-scoped signed uploads, ownership checks, asset deletion), and `/api/profiles/me`, `/api/profiles/me/avatar`, `/api/profiles/[username]`, `/api/uploads/sign`.
- Built live `/profile`, `/u/[username]`, `/settings` (`ProfileView`, `ProfileEditor`, `UserAvatar`), and `<Suspense>` session slots in `AppShell`.
- Added Vitest (`vitest.config.mts`) unit tests (`tests/unit/validators-scoring.test.ts`) and real MongoDB integration tests (`tests/integration/auth-profile-db.test.ts` via `mongodb-memory-server`).

---

## Current work

- Phase 2 verified cleanly across TypeScript, ESLint, Vitest (unit + MongoMemoryServer integration), and Next.js production build. Ready for Phase 3 upon user confirmation.

---

## Pending work

- **Phase 3:** AI Roast Generator (OpenRouter SDK client, Zod structured output validation, prompt engineering, bio/text generator for 3–5 roasts, intensity & style preferences, regeneration, private/public saving, rate limits, mocked + optional live OpenRouter test).
- **Phases 4–10:** Public Arena & Feed, Voting & Leaderboard, 1v1 Battles, Selfie Vision Roasting, Social Features, Advanced Experiences, Production Readiness.

---

## Architecture decisions

1. **Mongoose `^8.24.0` + `mongodb ^6.20.0`:** Selected to satisfy `@auth/mongodb-adapter@3.11.3`'s `peer mongodb@"^6"` cleanly without peer dependency overrides.
2. **Next.js 16 `cacheComponents` Rules:**
   - Do **not** export `export const runtime = "nodejs"` on Route Handlers under `cacheComponents: true` (Node.js is default and Next 16 rejects segment `runtime` exports).
   - Wrap client hooks like `usePathname()` and `useSearchParams()` inside `<Suspense>` boundaries (applied in `AppShell` and `/sign-in`, `/sign-up`) so dynamic routes like `/u/[username]` prerender cleanly.
3. **Standalone-Safe Compensating Rollback on Registration:** `registerUser` deletes the newly created `User` document if concurrent `ProfileModel.create()` hits `E11000` on `usernameLower`.
4. **Cloudinary IDOR Protection:** `signUserAvatarUpload` forces `folder = ai-roast-battle/avatars/<userId>` server-side, and `assertOwnedAvatarAsset` verifies ownership before persisting or destroying assets.
5. **Security Note on Env Files:** `.env.local` holds local dev secrets (including `AUTH_SECRET`, OpenRouter, and Cloudinary keys); `.env.example` remains secret-free.

---

## Database status

- **Collections Implemented & Indexed:**
  - `users` (`{ email: 1 }` unique, `{ status: 1, role: 1 }`)
  - `profiles` (`{ userId: 1 }` unique, `{ usernameLower: 1 }` unique, `{ "stats.allTimePoints": -1 }`, `{ "stats.seasonPoints": -1 }`)
  - `rate_limits` (`{ key: 1 }` unique, `{ expiresAt: 1 }` TTL `expireAfterSeconds: 0`)
- **Testing Database:** `mongodb-memory-server@11.4.0` verified working on `macOS arm64` + `Node v26.7.0`.
- **Runtime Note:** `.env.local` currently points `MONGODB_URI` to `mongodb://127.0.0.1:27017/ai_roast_battle`; set a MongoDB Atlas URI or run local `mongodb-community` before testing live browser auth against `npm run dev`.

---

## AI integration status

- **Status:** OpenRouter API key & default model env vars are configured in `.env.local` (gitignored); AI service & prompt implementation starts in Phase 3 (`docs/ai-system.md`).

---

## Skills and plugins

- **Inspected / Applied:** `project-context-management`, `mongodb-architecture`, `application-security-moderation`, `nextjs-fullstack-development` (updated to forbid `export const runtime = 'nodejs'` under `cacheComponents`), `testing-and-quality-assurance`, and `ponytail`.

---

## Files changed

### Phase 2 Added / Updated
- Sanitized `.env.example`; created gitignored `.env.local`
- Updated `package.json`, `package-lock.json`, `README.md`, `Context.md`, `docs/api.md`, `docs/architecture.md`, `.agents/skills/nextjs-fullstack-development/SKILL.md`
- Created `vitest.config.mts`, `tests/mocks/server-only.ts`, `tests/unit/validators-scoring.test.ts`, `tests/integration/auth-profile-db.test.ts`
- Created `src/types/next-auth.d.ts`, `src/lib/{env,api-response,scoring,rate-limit,auth.config,auth,auth-guards,cloudinary}.ts`, `src/lib/db/{mongoose,mongo-client}.ts`
- Created `src/models/{user,profile,rate-limit}.model.ts`
- Created `src/validators/{auth,profile}.ts`
- Created `src/repositories/{user,profile}.repository.ts`
- Created `src/services/{auth,profile}.service.ts`
- Created `src/proxy.ts`
- Created `src/app/api/auth/[...nextauth]/route.ts`, `src/app/api/auth/register/route.ts`, `src/app/api/profiles/me/route.ts`, `src/app/api/profiles/me/avatar/route.ts`, `src/app/api/profiles/[username]/route.ts`, `src/app/api/uploads/sign/route.ts`
- Created `src/components/features/auth/auth-form.tsx`, `src/components/features/profile/{user-avatar,profile-view,profile-editor}.tsx`, `src/components/layout/{session-slots,sign-out-button}.tsx` (removed obsolete `auth-phase-shell.tsx`)
- Updated `src/components/layout/app-shell.tsx`, `src/app/(app)/layout.tsx`, `src/app/(auth)/sign-in/page.tsx`, `src/app/(auth)/sign-up/page.tsx`, `src/app/(app)/profile/page.tsx`, `src/app/(app)/settings/page.tsx`, and created `src/app/(app)/u/[username]/page.tsx`.

---

## Testing and verification

- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm run lint` (`eslint`): **Passed** (0 errors/warnings).
- `npm test` (`vitest run`, run outside sandbox for `mongodb-memory-server` loopback binding): **Passed** — **2 test files, 9/9 tests passed** (`5` unit validator/scoring/Cloudinary tests, `4` MongoDB integration tests).
- `npm run build` (`next build`, run outside sandbox for Turbopack worker IPC & Google Fonts): **Passed** — 19 routes/API segments compiled cleanly (`Proxy` active, `/u/[username]` partial prerendered).

---

## User feedback and decisions

- User supplied OpenRouter and Cloudinary credentials in `.env.example` prior to Phase 2; moved credentials into `.env.local` (gitignored) and restored `.env.example` to safe empty placeholders per security rules.

---

## Next exact steps

1. **Begin Phase 3 — AI Roast Generator** (after reading `openrouter-ai-integration`, `roast-prompt-engineering`, `application-security-moderation`, and `testing-and-quality-assurance` skills):
   - Install `openai` official SDK for OpenRouter (`baseURL: 'https://openrouter.ai/api/v1'`).
   - Implement `RoastGeneration` and `Roast` Mongoose models + indexes (`src/models/roast-generation.model.ts`, `src/models/roast.model.ts`).
   - Implement `src/lib/ai/openrouter.ts` (server-only client, env-configured `OPENROUTER_MODEL`, timeouts, bounded transient retries, attribution headers) and `src/lib/ai/prompts/text-roast.ts` (style/intensity prompts, 3–5 varied comedic angles, anti-repetition, prompt-injection delimiters, hard safety rules).
   - Implement `src/lib/moderation.ts` (pre/post-generation safety screening & sanitization) and `src/validators/roast.ts`.
   - Implement `RoastGenerationRepository`, `RoastRepository`, and `RoastService` (generate 3–5 roasts, regenerate, select favorite, save private/public, update profile `totalRoastsCreated`).
   - Implement rate-limited Route Handlers (`POST /api/roasts/generate`, `POST /api/roasts/regenerate`, `POST /api/roasts`) and `/generate` interactive UI (intensity selector, style selector, loading shimmer, error/retry banner, 3–5 result cards, regenerate, copy, save private/publish public).
   - Write Vitest tests for Zod AI output parsing, safety screening, regeneration, visibility ownership, and optional live OpenRouter smoke check (when `OPENROUTER_API_KEY` is configured), then verify `typecheck`, `lint`, `test`, and `build`.

---

## Continuation instructions

When the user says **"Continue from Context.md"**:
1. Read `Context.md` completely and run `git status -s && git log -n 5 --oneline`.
2. Read `.agents/skills/project-context-management/SKILL.md`, `.agents/skills/openrouter-ai-integration/SKILL.md`, `.agents/skills/roast-prompt-engineering/SKILL.md`, and `.agents/skills/testing-and-quality-assurance/SKILL.md`.
3. Verify `.env.local` has `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` before running optional live OpenRouter checks.
4. Execute **Phase 3 — AI Roast Generator** starting at step 1 of **Next exact steps**, then verify, update `Context.md`, and stop for review.
