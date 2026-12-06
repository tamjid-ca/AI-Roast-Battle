# AI Roast Battle

A dark-mode-only social entertainment platform where users get roasted by AI, enter the Public Roast Arena, challenge friends or random opponents to 1v1 roast battles, vote with Fire / Mid / Trash reactions, climb seasonal and all-time leaderboards, and share punchy results.

> **Project Continuity:** Active development state is tracked in [`Context.md`](./Context.md). New sessions should start by reading `Context.md` completely.

---

## Core Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript (strict), Tailwind CSS v4, shadcn/ui, Framer Motion, Lucide Icons
- **Backend:** Next.js Route Handlers & Server Actions, Zod validation, layered Service / Repository architecture
- **Database:** MongoDB + Mongoose (`src/lib/db/mongoose.ts`) and native `MongoClient` (`@auth/mongodb-adapter`)
- **Authentication:** Auth.js (NextAuth v5) with Credentials + optional OAuth and server-enforced authorization
- **AI Provider:** OpenRouter (`https://openrouter.ai/api/v1` via OpenAI-compatible SDK, server-only)
- **Media Storage:** Cloudinary (signed uploads, transformations, server-controlled deletion)

---

## Documentation Index

| Document | Purpose |
| :--- | :--- |
| [`Context.md`](./Context.md) | Authoritative session continuity ledger & next exact steps |
| [`docs/architecture.md`](./docs/architecture.md) | Layered architecture, UI design system, scoring rules, future hooks |
| [`docs/database-schema.md`](./docs/database-schema.md) | MongoDB collections, indexes, ER overview, concurrency & aggregation |
| [`docs/api.md`](./docs/api.md) | API response contracts, validation, and endpoint specifications |
| [`docs/ai-system.md`](./docs/ai-system.md) | OpenRouter setup, structured output schemas, prompts, safety rails |
| [`docs/security.md`](./docs/security.md) | Auth, authorization, IDOR protection, rate limits, moderation |
| [`docs/development-roadmap.md`](./docs/development-roadmap.md) | Phased execution plan (Phases 0–10) & environment risks |

---

## Local Setup (Once Phase 1+ Application Files Are Scaffolded)

1. Copy `.env.example` to `.env.local` and supply `MONGODB_URI`, `AUTH_SECRET`, `OPENROUTER_API_KEY`, and Cloudinary credentials (as phases require them).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Run verification checks:
   ```bash
   npx tsc --noEmit && npm run lint && npm test && npm run build && npm run test:e2e
   ```

---

## Current Status

- **Phase 0 (Repository Discovery & Project Planning):** Completed — architecture, MongoDB schema, OpenRouter strategy, security model, roadmap, project docs, and `.agents/skills/` created.
- **Phase 1 (Application Foundation & Design System):** Completed — Next.js 16.5.0 App Router, strict TypeScript, Tailwind v4 dark-only Obsidian & Ember tokens, shadcn/ui primitives, responsive `AppShell`, and landing page verified.
- **Phase 2 (MongoDB, Authentication & Profiles):** Completed — Mongoose + native `MongoClient` singletons, `User`/`Profile`/`RateLimit` models & indexes, Auth.js v5 Credentials + `src/proxy.ts`, registration/login UI, profile view/editor (`/profile`, `/settings`, `/u/[username]`), server-signed Cloudinary avatar uploads/cleanup, and Vitest unit/MongoDB integration suite passing.
- **Phase 3 (AI Roast Generator):** Completed — OpenRouter server-only client (`openai` SDK), multi-angle roast prompt engineering, safety moderation screening, `RoastGeneration` & `Roast` models/repositories/services, rate-limited `/api/roasts/*` endpoints, interactive `/generate` AI Roast Studio, and live OpenRouter API verification.
- **Phase 4 (Public Arena & Roast Feed):** Completed — `RoastRequest` hot-seat submissions, cursor-paginated `/arena` feed (`recent` & `top`), `/roasts/[id]` & `/arena/requests/[id]` details, paginated comments, duplicate-safe reports, mutual user blocking, and role-guarded `/admin/moderation` console.
- **Phase 5 (Voting & Leaderboard):** Completed — Fire/Mid/Trash voting with unique DB vote & self-vote locks, immutable `PointLedger` audit trail, atomic zero-floored point updates, rank/title/`crowd_pleaser` badge updates, `Season` & `LeaderboardSnapshot`, MongoDB aggregations for All-Time & Seasonal `/leaderboard`, and interactive reaction bars across Arena & Roast Detail.
- **Phase 6 (One-versus-One Battles):** Completed — `Battle` & `BattleParticipant` models/indexes, friend challenges (username or invite code) and random matchmaking with privacy/block enforcement, paired OpenRouter AI battle roast generation when both submissions are ready, configurable 24h community voting, concurrent-safe atomic `finalizeBattle`, idempotent winner/streak/draw/participation `PointLedger` awards + badges (`battle_tested`, `hot_streak_3`, `hot_streak_5`), `/api/battles/**` endpoints, and `/battles` + `/battles/[id]` UI.
- **Phase 7 (Image Uploads & Vision Roasting):** Completed — verified `OPENROUTER_VISION_MODEL` multimodal capability (`openai/gpt-4o-mini`), server-signed Cloudinary selfie uploads (`<= 5 MB`) scoped to `ai-roast-battle/selfies/<userId>`, ownership-checked `DELETE /api/uploads/[publicId]`, explicit consent & retention toggles (`POST /api/roasts/generate-vision`), safety-constrained vision prompts, and Selfie Vision tab in `/generate`.
- **Phase 8 (Social Features):** Completed — Follow/unfollow social graph + `followers_only` profile unlocking, paginated followers/following lists, idempotent Saved/Bookmarked Roasts (`/saved`), Hot Seat loss acceptance & Revenge Roasts, Battle Comments, cursor-paginated Notifications (`/notifications` + unread badge), and Daily Roast of the Day spotlight.
- **Phase 9 (Advanced & Future-Vision Experiences):** Completed — Roast Roulette quick-draw pairing, 4–8 participant Group Roast battles (`maxParticipants`, early host start at 4+, multi-player AI generation & finalization), offline Canvas `1200x675` PNG Shareable Roast & Battle Cards, and visibility-aware 10s Live Voting polling on battle rooms.
- **Phase 10 (Security Hardening, Performance, QA & Release Readiness):** Completed — extracted browser-safe domain constants (`src/lib/constants.ts`) preventing Mongoose client bundle leakage, added `trustHost: true` and `auth:login` brute-force rate limiting, added `parseJsonBody`/`CastError` safe `400` responses, enforced Content Security Policy headers in `next.config.ts`, implemented `GET /api/health` readiness probes, added `error.tsx`/`global-error.tsx`/`loading.tsx`, added `robots.ts`/`sitemap.ts`/`opengraph-image.tsx` + OpenGraph/Twitter metadata, aligned Next.js 16 `connection()` dynamic boundaries, and verified end-to-end with `@playwright/test` E2E + Vitest + production build.
- **Project Status:** **Complete (Phases 0–10 verified and release-ready).**
