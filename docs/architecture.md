# System Architecture — AI Roast Battle

## 1. Architectural Principles

1. **Strict Layer Separation:** UI components never access MongoDB, OpenRouter, or Cloudinary directly. Route Handlers and Server Actions validate input with Zod, resolve server session identity, enforce rate limits/authorization, and delegate to domain `services/`.
2. **Dark Mode Only:** Permanent `.dark` class on `<html>` with obsidian/charcoal surfaces and flame-inspired ember accents. No light theme and no theme toggle.
3. **Node.js Runtime for Persistence & Integrations:** Mongoose (`net`/TCP sockets), `@auth/mongodb-adapter`, OpenRouter SDK, and Cloudinary SDK execute on the default Node.js runtime (`export const runtime = 'nodejs'` is omitted on Route Handlers when Next.js 16 `cacheComponents` is enabled). Edge `src/proxy.ts` remains lightweight and imports only Edge-safe `auth.config.ts`.
4. **No Premature Infrastructure:** MVP runs cleanly on Next.js + MongoDB + OpenRouter + Cloudinary without Redis, WebSockets, or standalone job queues. Collections and service interfaces are designed cleanly so Phase 9 features (live updates, Roast Roulette, Group Roast) can plug in later without rewrites.

---

## 2. Planned Repository Structure

```text
src/
├── app/
│   ├── (marketing)/             # Landing page, public leaderboard preview, legal/safety info
│   ├── (auth)/                  # Sign-in, sign-up, onboarding profile setup
│   ├── (app)/                   # Authenticated/interactive shell (Arena, Generator, Battles, Profile)
│   ├── admin/moderation/        # Role-guarded moderation queue & audit log
│   ├── error.tsx / global-error.tsx # Dark-only error recovery boundaries & loading states
│   ├── robots.ts / sitemap.ts   # SEO crawler rules & cached sitemap (`"use cache"`)
│   ├── opengraph-image.tsx      # Branded 1200x630 OpenGraph preview card
│   └── api/                     # Thin REST/JSON Route Handlers (Node.js runtime, including `/api/health`)
├── components/
│   ├── ui/                      # Customized shadcn/ui primitives (dark-only tokens)
│   ├── layout/                  # AppShell, TopNav, SideNav, MobileTabBar, ErrorFallback
│   └── features/                # Domain UI modules (generator, arena, battles, leaderboard, profile, social)
├── lib/
│   ├── constants.ts             # Browser-safe domain enums & types (zero Mongoose imports)
│   ├── site-url.ts              # Canonical URL resolver for metadata, robots, and sitemap
│   ├── env.ts                   # Zod-validated server environment variables
│   ├── db/
│   │   ├── mongoose.ts          # Cached Mongoose connection singleton
│   │   └── mongo-client.ts      # Cached MongoClient promise for Auth.js adapter
│   ├── ai/
│   │   ├── openrouter.ts        # Server-only OpenAI SDK configured for OpenRouter
│   │   └── prompts/             # Text, battle, revenge, and Phase 7 vision prompt builders
│   ├── auth.config.ts           # Edge-safe Auth.js config (providers/pages/callbacks)
│   ├── auth.ts                  # Full Node Auth.js v5 config + MongoDBAdapter + Credentials
│   ├── cloudinary.ts            # Server-only Cloudinary SDK wrapper
│   ├── scoring.ts               # Centralized points, ranks, titles, streaks, badge rules
│   ├── moderation.ts            # Content boundaries, input sanitization, safety checks
│   └── rate-limit.ts            # MongoDB TTL-backed rate limiter
├── models/                      # Mongoose schemas & TypeScript model interfaces
├── repositories/                # MongoDB queries, aggregations, cursor pagination
├── services/                    # Domain business logic & invariant enforcement
├── validators/                  # Shared Zod schemas for API/action validation
└── types/                       # Shared domain DTOs and Auth.js module augmentations
```

---

## 3. Request & Data Flow

```text
Browser (React Client / RSC)
   │
   ├── Server Component Read ──▶ Service ──▶ Repository ──▶ MongoDB (Mongoose .lean())
   │
   └── Mutation (POST/PATCH/DELETE to /api/*)
          │
          ├── 1. auth() session + DB active/role verification
          ├── 2. Rate Limit check (MongoDB TTL counter)
          ├── 3. Zod input validation & sanitization
          ├── 4. Domain Service (ownership, state transitions, scoring, safety)
          └── 5. Repository atomic write / OpenRouter / Cloudinary
```

---

## 4. Dark UI Design System

- **Palette (Obsidian & Ember):**
  - Background Canvas: `#09090B`
  - Surface / Cards: `#111114`, Elevated Interactive Surface: `#18181B`
  - Hairline Borders: `#27272A` (`rgba(255, 255, 255, 0.08)`)
  - Primary Flame Accent: `#F97316` (Ember Orange) transitioning sparingly to `#EF4444` (Crimson) on primary CTAs, active battle heat bars, and rank highlights
  - Reaction Semantics: **Fire** (`#F97316`), **Mid** (`#EAB308`), **Trash** (`#71717A` / `#DC2626`)
  - Text Hierarchy: Primary `#F4F4F5`, Secondary `#A1A1AA`, Muted `#71717A`
- **Typography:** `Space Grotesk` (display headings), `Inter` (body/UI), `JetBrains Mono` (scores, streaks, rank numbers) loaded via `next/font/google`.
- **Icons & Motion:** `lucide-react` exclusively (no raw emoji icons). Framer Motion used strictly for purposeful transitions (roast card reveal, vote meter bar updates, modal/sheet states) respecting `prefers-reduced-motion`.
- **Navigation Shell:**
  - Desktop: Persistent compact left sidebar (`Arena`, `Roast AI`, `Battles`, `Leaderboard`, `Saved`, `Notifications`, `Profile`) + top utility bar (search/quick challenge CTA).
  - Mobile: Sticky top header + bottom tab bar for primary hubs (`Arena`, `Generate`, `Battles`, `Ranks`, `Profile`).

---

## 5. Centralized Scoring, Ranks, Titles & Badges (`src/lib/scoring.ts`)

All point awards are calculated exclusively on the server via `src/lib/scoring.ts` and persisted through `PointLedger` with unique idempotency keys.

### Point Table

| Event | Points | Notes |
| :--- | :---: | :--- |
| Fire vote received | `+10` | Roast score weight `+3` |
| Mid vote received | `+2` | Roast score weight `+1` |
| Trash vote received | `-2` | Roast score weight `-1`; profile total floored at `0` |
| 1v1 Battle win | `+50` | Plus streak bonus: `min(newStreak * 10, 50)` |
| 1v1 Battle draw | `+20` | Awarded to both participants |
| 1v1 Battle participation (loss) | `+10` | Only if participant submitted cleanly |
| Revenge Roast threshold (5+ Fire) | `+15` | One-time bonus per qualifying revenge roast |
| Daily Roast of the Day | `+100` | One-time daily feature award |

### Rank Tiers & Titles

| Points Range | Rank Tier | Default Title |
| :--- | :--- | :--- |
| `0 – 99` | Kindling | Fresh Meat |
| `100 – 299` | Spark | Benchwarmer |
| `300 – 699` | Ember | Heckler |
| `700 – 1,499` | Blaze | Crowd Killer |
| `1,500 – 2,999` | Inferno | Main Event |
| `3,000+` | Apex Pyromaniac | Untouchable |

### Initial Badge Catalog

- `first_blood` — Published first public roast
- `crowd_pleaser` — Earned 25+ Fire votes on a single roast
- `battle_tested` — Won first 1v1 roast battle
- `hot_streak_3` / `hot_streak_5` — Achieved 3 or 5 consecutive 1v1 battle wins
- `revenge_served` — Posted an accepted or positive-score revenge roast
- `roast_of_the_day` — Featured as Daily Roast of the Day

---

## 6. Future-Proofing Hooks (Phases 7–9)

- **Phase 7 (Selfie Vision):** `RoastGeneration.targetType` includes `'selfie'`; `Roast.mediaAsset` stores `{ publicId, secureUrl, consentConfirmed, retentionExpiresAt }`. OpenRouter client separates `OPENROUTER_VISION_MODEL`.
- **Phase 9 (Roast Roulette & Group Roast):** `Battle.mode` supports `'1v1_friend' | '1v1_random' | 'roulette' | 'group'`; `BattleParticipant` models 2..N players in a separate normalized collection (`unique { battleId, userId }`) rather than hardcoding `player1`/`player2` columns.
- **Phase 9 (Real-Time Vote Updates):** Polling/SSE or optional Pusher/Socket integration can subscribe to battle vote deltas without changing MongoDB `Vote` or `PointLedger` invariants.
- **Phase 9 (Shareable Battle Cards):** Server-side OpenGraph (`next/og` / `@vercel/og`) image generation endpoints can read finalized `Battle` + `Profile` projections cleanly.
