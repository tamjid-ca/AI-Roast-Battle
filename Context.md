# Context.md — AI Roast Battle Continuity Ledger

> **Authoritative Project Record:** Read this file completely at the start of every session before modifying code. Never claim work is complete unless verified against real repository files and command output.

---

## Project overview

**AI Roast Battle** is a dark-mode-only social entertainment platform where users get roasted by AI, enter a Public Roast Arena, challenge friends or random users to 1v1 roast battles, vote with Fire / Mid / Trash reactions, earn points, ranks, titles, and badges on seasonal and all-time leaderboards, and interact socially.

### Mandatory Technical Decisions
- **Frontend:** Next.js (App Router), React, TypeScript (strict), Tailwind CSS v4, shadcn/ui, Framer Motion, Lucide Icons. **Dark mode only — no light mode and no theme toggle.**
- **Backend:** Next.js Route Handlers & Server Actions (Node.js runtime for DB/AI/media), Zod validation, layered Service / Repository architecture.
- **Database:** **MongoDB is mandatory** (Mongoose for domain schemas/aggregations + cached `MongoClient` for Auth.js adapter). Do **not** use PostgreSQL or Prisma. Do **not** assume standalone MongoDB supports multi-document transactions.
- **AI Provider:** **OpenRouter is mandatory** (`https://openrouter.ai/api/v1` via `openai` SDK, server-only, configurable via `OPENROUTER_MODEL` and `OPENROUTER_VISION_MODEL`). Never integrate directly with OpenAI/Anthropic/ElevenLabs.
- **Authentication:** Auth.js (NextAuth v5) with `@auth/mongodb-adapter`, Credentials + optional OAuth, `session: { strategy: "jwt" }`, plus DB-verified authorization on sensitive operations.
- **Media Storage:** Cloudinary (server-signed uploads scoped to `session.user.id`, strict validation, server-side `destroy` on deletion).
- **MVP Infrastructure Boundary:** No Redis, WebSockets, Pusher, or background worker queues in MVP unless a later phase requires them.

---

## Current project status

- **Current Phase:** Phase 0 — Repository Discovery and Project Planning (**Complete**)
- **Overall Completion:** ~5% (Planning, architecture, database schema, AI/security specs, custom project skills, and continuity foundation established; application code starts in Phase 1).

---

## Completed work

- Inspected workspace (`/Users/mdshahadathossain/Documents/AI Roast Battle /AI-Roast-Battle`), git state (unborn `main` branch, remote `https://github.com/tamjid-ca/AI-Roast-Battle.git`), and local environment (`macOS arm64`, `node v26.7.0`, `npm 11.19.0`, `agy 1.5.25`, `brew`, `python3`; no `mongod`, `mongosh`, `docker`, or `gh`).
- Inspected Antigravity customization system (`agy-customizations`, `antigravity_guide`, `plugin` skills) and installed plugins (`ponytail` in `~/.gemini/config/plugins/ponytail/`).
- Researched official documentation for Next.js App Router (16.x/15.x LTS), Mongoose (9.x) & MongoDB Next.js pooling, Auth.js v5 + `@auth/mongodb-adapter` Credentials/JWT rules, OpenRouter OpenAI-SDK/vision/structured-outputs, shadcn/ui + Tailwind v4, and Cloudinary signed upload/destroy patterns.
- Designed full system architecture, 15+ collection MongoDB schema, centralized scoring/rank/badge model, OpenRouter AI pipeline, security/moderation framework, and 10-phase roadmap.
- Created 8 workspace-scoped custom skills under `.agents/skills/*/SKILL.md`.
- Created `.gitignore`, `.env.example`, `README.md`, `docs/*`, and initialized `Context.md`.

---

## Current work

- Phase 0 deliverables finalized and verified against repository files. No application source code created yet (per Phase 0 instructions).

---

## Pending work

- **Phase 1:** Application foundation and dark design system (Next.js App Router, strict TypeScript, Tailwind v4, shadcn/ui dark-only theme, `AppShell` navigation, reusable UI primitives, responsive landing page, linting/typecheck/build setup).
- **Phases 2–10:** MongoDB/Auth/Profiles, AI Roast Generator, Public Arena, Voting & Leaderboard, 1v1 Battles, Selfie Vision Roasting, Social Features, Advanced Experiences, and Production Readiness.

---

## Architecture decisions

1. **Auth vs Profile Collection Split:** Keep Auth.js adapter fields in `users`/`accounts` and competitive/social identity (`usernameLower`, `bio`, `roastPreference`, `privacy`, `stats`, `rankTier`, `badges`) in a 1:1 `profiles` collection to prevent adapter writes from bypassing Mongoose profile invariants.
2. **Standalone-Safe Concurrency:** Avoid multi-document MongoDB transaction assumptions. Enforce single-vote uniqueness via `{ voterId, targetType, targetId }` unique index, point award idempotency via `point_ledger.idempotencyKey` unique index, and battle finalization via conditional `findOneAndUpdate` (`voting_open -> finalizing -> finalized`).
3. **Auth.js v5 JWT + DB Check:** Because Auth.js Credentials provider requires `session: { strategy: "jwt" }`, Edge middleware/proxy uses lightweight `auth.config.ts` while sensitive API/service mutations re-check `users.status` and `users.role` in MongoDB.
4. **Scalable Leaderboard Snapshots:** Store `leaderboard_snapshots` as one document per ranked user per snapshot rather than embedding large arrays inside a single 16MB-capped document.
5. **Pure-JS Password Hashing:** Prefer `bcryptjs` (or Node built-in `crypto.scrypt`) over native C++ `bcrypt` to avoid Node `v26.7.0` native compilation issues.

---

## Database status

- **Connection:** Not initialized yet (code starts in Phase 2).
- **Planned Collections (19, plus optional Auth.js `verification_tokens`):** `users`, `accounts` (Auth.js), `profiles`, `roast_generations`, `roast_requests`, `roasts`, `battles`, `battle_participants`, `votes`, `comments`, `follows`, `saved_roasts`, `user_blocks`, `notifications`, `reports`, `seasons`, `point_ledger`, `leaderboard_snapshots`, `rate_limits`.
- **Schema Reference:** [`docs/database-schema.md`](./docs/database-schema.md).

---

## AI integration status

- **Status:** Architecture and prompt framework documented in [`docs/ai-system.md`](./docs/ai-system.md); implementation scheduled for Phase 3 (text) and Phase 7 (vision).
- **Configuration Plan:** Server-only `openai` SDK targeting `https://openrouter.ai/api/v1` using `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_VISION_MODEL`, `OPENROUTER_SITE_URL`, and `OPENROUTER_APP_NAME`. No secrets stored in repo.

---

## Skills and plugins

- **Built-in & Global Skills Inspected:** `agy-customizations`, `antigravity_guide`, `plugin`, and installed user plugin `ponytail` (`~/.gemini/config/plugins/ponytail/skills/ponytail/SKILL.md`).
- **Workspace Custom Skills Created (`.agents/skills/`):**
  1. `project-context-management` — `Context.md` continuity and phase completion protocol.
  2. `nextjs-fullstack-development` — App Router, Node vs Edge runtime boundaries, strict TS, service/repo layering.
  3. `mongodb-architecture` — Mongoose pooling, Auth.js split, unique indexes, standalone-safe concurrency.
  4. `openrouter-ai-integration` — Server-only OpenRouter SDK, timeouts, retries, Zod structured outputs.
  5. `roast-prompt-engineering` — Multi-angle punchy roast prompts, anti-repetition, safety boundaries, injection defense.
  6. `dark-ui-design-system` — Dark-mode-only obsidian/ember tokens, shadcn/ui, Lucide icons, Framer Motion restraint.
  7. `application-security-moderation` — Auth/IDOR guards, rate limits, Cloudinary signed upload safety, moderation.
  8. `testing-and-quality-assurance` — Typecheck, lint, Vitest unit/DB integration, Playwright verification rules.

---

## Files changed

- Created `.gitignore`
- Created `.env.example`
- Created `README.md`
- Created `Context.md`
- Created `docs/architecture.md`
- Created `docs/database-schema.md`
- Created `docs/api.md`
- Created `docs/ai-system.md`
- Created `docs/security.md`
- Created `docs/development-roadmap.md`
- Created `.agents/skills/project-context-management/SKILL.md`
- Created `.agents/skills/nextjs-fullstack-development/SKILL.md`
- Created `.agents/skills/mongodb-architecture/SKILL.md`
- Created `.agents/skills/openrouter-ai-integration/SKILL.md`
- Created `.agents/skills/roast-prompt-engineering/SKILL.md`
- Created `.agents/skills/dark-ui-design-system/SKILL.md`
- Created `.agents/skills/application-security-moderation/SKILL.md`
- Created `.agents/skills/testing-and-quality-assurance/SKILL.md`

---

## Testing and verification

- **Environment & Repo Discovery Commands Run:**
  - `ls -la && git status -s`: Confirmed empty workspace with only `.git` (`HEAD -> refs/heads/main`, remote `origin = https://github.com/tamjid-ca/AI-Roast-Battle.git`).
  - `node -v && npm -v && agy --version`: `v26.7.0`, `11.19.0`, `1.5.25`.
  - `which mongod mongosh docker gh git eslint tsc`: `mongod`, `mongosh`, `docker`, `gh` not installed locally; `brew` and `python3` available.
- **Phase 0 File & Frontmatter Verification:** Verified all created docs, `.env.example` (no secrets), and YAML frontmatter across all 8 `.agents/skills/*/SKILL.md` files (executed before final report).
- **Application Tests:** None yet (no application code exists in Phase 0).

---

## User feedback and decisions

- Initial project brief approved as authoritative roadmap and architecture constraints (Next.js App Router, strict TypeScript, Tailwind, shadcn/ui, dark mode only, MongoDB/Mongoose, Auth.js, OpenRouter only, Cloudinary, phased execution stopping after each phase).

---

## Next exact steps

1. **Begin Phase 1 — Application Foundation and Design System** (after reading `dark-ui-design-system` and `nextjs-fullstack-development` skills):
   - Scaffold Next.js App Router application (`TypeScript`, `Tailwind CSS`, `ESLint`, `src/` directory, App Router) in the workspace root without overwriting existing `docs/`, `.agents/`, `Context.md`, `README.md`, or `.env.example`.
   - Configure strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true` or equivalent) and add `typecheck` / `lint` scripts.
   - Install `lucide-react`, `framer-motion`, `zod`, and initialize `shadcn/ui` with **dark-mode-only** CSS tokens (`className="dark"` on `<html>`, no `next-themes`, no theme toggle).
   - Build reusable design system primitives (`Button`, `Input`, `Textarea`, `Card`, `Dialog`, `Badge`, `Tabs`, `Skeleton`, `EmptyState`, `ErrorBanner`, toast/feedback) and shared responsive `AppShell` (`TopNav`, `SideNav`, `MobileTabBar`).
   - Build the polished dark-mode Landing Page (`/`) and placeholder navigation shell routes cleanly ready for Phase 2+.
   - Verify with `npx tsc --noEmit`, `npm run lint`, and `npm run build`, update `Context.md`, and stop for review.

---

## Continuation instructions

When the user says **"Continue from Context.md"**:
1. Read `Context.md` completely and run `git status -s`.
2. Read `.agents/skills/project-context-management/SKILL.md`, `.agents/skills/nextjs-fullstack-development/SKILL.md`, and `.agents/skills/dark-ui-design-system/SKILL.md`.
3. Verify current directory contents match Phase 0 completion.
4. Execute **Phase 1 — Application Foundation and Design System** starting at step 1 of **Next exact steps**, then verify, update `Context.md`, and stop for review.
