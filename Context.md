# Context.md — AI Roast Battle Continuity Ledger

> **Authoritative Project Record:** Read this file completely at the start of every session before modifying code. Never claim work is complete unless verified against real repository files and command output.

---

## Project overview

**AI Roast Battle** is a dark-mode-only social entertainment platform where users get roasted by AI, enter a Public Roast Arena, challenge friends or random users to 1v1 roast battles, vote with Fire / Mid / Trash reactions, earn points, ranks, titles, and badges on seasonal and all-time leaderboards, and interact socially.

### Mandatory Technical Decisions
- **Frontend:** Next.js `16.5.0` (App Router, Turbopack, `cacheComponents: true`), React `19.3.1`, TypeScript (strict + `noUncheckedIndexedAccess`), Tailwind CSS `4.3.3`, shadcn/ui (`radix-nova`), Framer Motion, Lucide Icons. **Dark mode only — no light mode and no theme toggle.**
- **Backend:** Next.js Route Handlers & Server Actions (Node.js runtime for DB/AI/media), Zod validation, layered Service / Repository architecture.
- **Database:** **MongoDB is mandatory** (Mongoose for domain schemas/aggregations + cached `MongoClient` for Auth.js adapter). Do **not** use PostgreSQL or Prisma. Do **not** assume standalone MongoDB supports multi-document transactions.
- **AI Provider:** **OpenRouter is mandatory** (`https://openrouter.ai/api/v1` via `openai` SDK, server-only, configurable via `OPENROUTER_MODEL` and `OPENROUTER_VISION_MODEL`). Never integrate directly with OpenAI/Anthropic/ElevenLabs.
- **Authentication:** Auth.js (NextAuth v5) with `@auth/mongodb-adapter`, Credentials + optional OAuth, `session: { strategy: "jwt" }`, plus DB-verified authorization on sensitive operations.
- **Media Storage:** Cloudinary (server-signed uploads scoped to `session.user.id`, strict validation, server-side `destroy` on deletion).
- **MVP Infrastructure Boundary:** No Redis, WebSockets, Pusher, or background worker queues in MVP unless a later phase requires them.

---

## Current project status

- **Current Phase:** Phase 1 — Application Foundation and Design System (**Complete**)
- **Overall Completion:** ~15% (Phase 0 planning and Phase 1 Next.js dark-mode design system, reusable primitives, `AppShell`, landing page, and navigable route shells completed and verified).

---

## Completed work

### Phase 0
- Workspace & environment discovery, official documentation research, system/DB/AI/security/roadmap documentation (`docs/*`), `.env.example`, `.gitignore`, `README.md`, 8 custom `.agents/skills/*`, and `Context.md`.

### Phase 1
- Scaffolded Next.js `16.5.0` App Router project (`src/` directory, ESLint flat config, Turbopack + `@tailwindcss/turbopack`, `AGENTS.md`).
- Configured strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `noFallthroughCasesInSwitch`, `forceConsistentCasingInFileNames`) and added `npm run typecheck`.
- Configured `next.config.ts` with baseline HTTP security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), Cloudinary image `remotePatterns`, and Next 16.5 `cacheComponents` + `partialPrefetching`.
- Established dark-mode-only Obsidian & Ember palette (`#09090B` canvas, `#111114` cards, `#18181B` secondary surfaces, `#F97316` -> `#EF4444` flame accents) in `src/app/globals.css` and `src/app/layout.tsx` (`className="dark"`, `Inter`, `Space Grotesk`, `JetBrains Mono`, no `next-themes`, no theme toggle).
- Initialized shadcn/ui (`radix-nova`) and added customized dark primitives (`button` with `flame` variant, `badge` with semantic ember/crimson/amber variants, `input`, `textarea`, `card`, `dialog`, `tabs`, `skeleton`, `separator`, `label`).
- Built reusable feedback & layout components (`BrandMark`, `EmptyState`, `StatusBanner`, `RoastCardSkeleton`, `ToastProvider`/`useToast`, reduced-motion `FadeIn`/`StaggerGroup`, `AppShell` with desktop sidebar + mobile top bar + mobile bottom tabs, `MarketingHeader`, `MarketingFooter`, `PageHeader`, `PhaseShellView`, `AuthPhaseShell`).
- Built responsive Landing Page (`/`), custom `not-found.tsx`, and Phase-labelled shell routes (`/arena`, `/generate`, `/battles`, `/leaderboard`, `/saved`, `/notifications`, `/profile`, `/settings`, `/sign-in`, `/sign-up`).

---

## Current work

- Phase 1 foundation verified cleanly (`typecheck`, `lint`, `next build`, and prerendered HTML check). Ready for Phase 2 upon user confirmation.

---

## Pending work

- **Phase 2:** MongoDB, authentication, and profiles (connection singletons, Mongoose User/Profile/RateLimit models & indexes, Auth.js v5 + `@auth/mongodb-adapter` + Credentials + `src/proxy.ts`, registration/login, protected routes, profile creation/editing, Cloudinary avatar signing/cleanup, Vitest + DB integration setup).
- **Phases 3–10:** AI Roast Generator (OpenRouter), Public Arena, Voting & Leaderboard, 1v1 Battles, Selfie Vision Roasting, Social Features, Advanced Experiences, Production Readiness.

---

## Architecture decisions

1. **Next.js 16.5 `proxy.ts` & `cacheComponents`:** Inspected bundled `node_modules/next/dist/docs/` — Next.js 16 replaces `middleware.ts` with `src/proxy.ts` (`export function proxy(...)`), and `cacheComponents: true` requires `<Suspense>` around Server Components doing request-time dynamic reads (`auth()`, `cookies()`, uncached DB queries) in Phase 2+.
2. **Strictly Dark-Only Implementation:** `:root` and `.dark` share identical Obsidian & Ember CSS tokens in `src/app/globals.css`, `html` carries `className="dark"` and `colorScheme: "dark"`, and `next-themes` was intentionally omitted.
3. **Tailwind v4 + shadcn `radix-nova` (`cn` package):** `shadcn init` uses `cn` (`src/lib/utils.ts` re-exports `cn`) and `@tailwindcss/turbopack`.
4. **Auth vs Profile Collection Split & Standalone-Safe Concurrency:** Carried forward from Phase 0 (`docs/database-schema.md`).

---

## Database status

- **Connection:** Not initialized yet (scheduled for Phase 2).
- **Local Environment Note:** Neither `mongod`, `mongosh`, nor `docker` is installed on this host (`macOS arm64`, `node v26.7.0`). Phase 2 will use `MONGODB_URI` (Atlas or local Homebrew `mongodb-community`) for runtime verification and test `mongodb-memory-server` compatibility for automated integration tests.

---

## AI integration status

- **Status:** Planned in `docs/ai-system.md`; implementation scheduled for Phase 3 (text) and Phase 7 (vision).

---

## Skills and plugins

- **Inspected:** `project-context-management`, `nextjs-fullstack-development` (updated with Next.js 16 `proxy.ts` and `cacheComponents` rules), `dark-ui-design-system`, `testing-and-quality-assurance`, and `ponytail` philosophy.

---

## Files changed

### Phase 1 Added / Updated
- `package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.mjs`, `next.config.ts`, `next-env.d.ts`, `components.json`, `AGENTS.md`, `public/*`
- `src/app/globals.css`, `src/app/layout.tsx`, `src/app/not-found.tsx`
- `src/app/(marketing)/layout.tsx`, `src/app/(marketing)/page.tsx`
- `src/app/(auth)/layout.tsx`, `src/app/(auth)/sign-in/page.tsx`, `src/app/(auth)/sign-up/page.tsx`
- `src/app/(app)/layout.tsx`, `src/app/(app)/arena/page.tsx`, `src/app/(app)/generate/page.tsx`, `src/app/(app)/battles/page.tsx`, `src/app/(app)/leaderboard/page.tsx`, `src/app/(app)/saved/page.tsx`, `src/app/(app)/notifications/page.tsx`, `src/app/(app)/profile/page.tsx`, `src/app/(app)/settings/page.tsx`
- `src/lib/utils.ts`
- `src/components/ui/{badge,brand-mark,button,card,dialog,feedback,input,label,motion,separator,skeleton,tabs,textarea,toast}.tsx`
- `src/components/layout/{app-shell,marketing-footer,marketing-header,nav-items,page-header,phase-placeholder}.tsx`
- `src/components/features/landing/landing-preview.tsx`, `src/components/features/auth/auth-phase-shell.tsx`
- Updated `.agents/skills/nextjs-fullstack-development/SKILL.md`, `README.md`, `Context.md`.

---

## Testing and verification

- `npm run typecheck` (`tsc --noEmit`): **Passed** (0 errors).
- `npm run lint` (`eslint`): **Passed** (0 warnings/errors).
- `npm run build` (`next build`, run outside sandbox so Turbopack worker IPC and Google Fonts fetch succeeded): **Passed** — 14/14 static pages compiled and prerendered cleanly (`/`, `/_not-found`, `/arena`, `/battles`, `/generate`, `/leaderboard`, `/notifications`, `/profile`, `/saved`, `/settings`, `/sign-in`, `/sign-up`).
- Prerendered HTML verification (`python3` check on `.next/server/app/{index,arena,sign-in}.html`): Verified `class="dark ..."` on `<html>`, brand rendering, and absence of `__next_error__`.
- Note: Interactive browser rendering/viewport pixel check via live dev server was not run in Phase 1 (only static SSR HTML + production compilation verified).

---

## User feedback and decisions

- User issued `Continue from Context.md` after Phase 0 completion (commit `720ee90`).

---

## Next exact steps

1. **Begin Phase 2 — MongoDB, Authentication, and Profiles** (after reading `mongodb-architecture`, `application-security-moderation`, `nextjs-fullstack-development`, and `testing-and-quality-assurance` skills):
   - Install `mongoose`, `mongodb`, `next-auth@beta`, `@auth/mongodb-adapter`, `bcryptjs`, `@types/bcryptjs`, `cloudinary`, `server-only`, and `vitest` (plus test DB helper `mongodb-memory-server` if compatible with macOS arm64 + Node `v26.7.0`).
   - Implement `src/lib/env.ts` (Zod env validation), `src/lib/db/mongoose.ts`, and `src/lib/db/mongo-client.ts`.
   - Implement Mongoose models & indexes for `User`, `Profile`, and `RateLimit` (`src/models/`).
   - Implement Auth.js v5 (`src/lib/auth.config.ts`, `src/lib/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/proxy.ts` for optimistic route protection) + `POST /api/auth/register` + live `/sign-in` and `/sign-up` forms.
   - Implement `ProfileRepository` & `ProfileService`, `/profile` and `/settings` profile editing (bio max 150 chars, roast preference, privacy settings), and server-signed Cloudinary avatar upload (`POST /api/uploads/sign` + old avatar `destroy`).
   - Add Vitest unit & integration tests (validators, auth registration/login/session guards, profile ownership/privacy, unique indexes) and verify `typecheck`, `lint`, `test`, and `build`.

---

## Continuation instructions

When the user says **"Continue from Context.md"**:
1. Read `Context.md` completely and run `git status -s && git log -n 5 --oneline`.
2. Read `.agents/skills/project-context-management/SKILL.md`, `.agents/skills/mongodb-architecture/SKILL.md`, `.agents/skills/application-security-moderation/SKILL.md`, and `.agents/skills/testing-and-quality-assurance/SKILL.md`.
3. Verify existing Phase 1 files in `src/` and check whether `MONGODB_URI` is present in `.env.local` (or confirm test strategy with `mongodb-memory-server`).
4. Execute **Phase 2 — MongoDB, Authentication, and Profiles** starting at step 1 of **Next exact steps**, then verify, update `Context.md`, and stop for review.
