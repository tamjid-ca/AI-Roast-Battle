# Development Roadmap — AI Roast Battle

## Phase Overview & Gates

| Phase | Scope | Verification Gate |
| :---: | :--- | :--- |
| **0** | Repo discovery, stack verification, architecture, DB schema, docs, skills, `Context.md` | Docs, `.env.example`, `.agents/skills/*`, `Context.md` complete & verified |
| **1** | Next.js App Router scaffold, strict TS, Tailwind v4, shadcn/ui dark-only system, `AppShell`, landing page | `tsc --noEmit`, `npm run lint`, build check, responsive dark UI verified |
| **2** | MongoDB pooling, Auth.js v5 + `@auth/mongodb-adapter`, registration/login, protected routes, profiles, Cloudinary avatar setup | Auth/profile integration tests, protected route checks, indexes verified |
| **3** | OpenRouter centralized AI service, bio/text generator (3–5 roasts), intensity/style, regeneration, save private/public, rate limits | Zod AI schema tests, mocked + optional live OpenRouter tests |
| **4** | Public Arena hot seat & feed, roast details, cursor pagination, comments, reporting & initial moderation entry points | Arena feed, visibility privacy, comment & report tests |
| **5** | Fire/Mid/Trash voting, self/duplicate-vote locks, `PointLedger`, ranks/titles/badges, all-time & seasonal leaderboards | Concurrency/duplicate-vote tests, scoring & leaderboard aggregation tests |
| **6** | 1v1 friend & random battles, invite/accept/decline, AI battle roasts, 24h voting, atomic finalization & point awards | Battle state-machine & atomic finalization tests |
| **7** | Cloudinary selfie upload + consent/retention, verified `OPENROUTER_VISION_MODEL` integration, image roast generation & cleanup | Upload signature/ownership tests, vision prompt & deletion tests |
| **8** | Follow/unfollow, lists, Revenge Roast, notifications, saved roasts, threaded comments, Daily Roast of the Day | Social service & privacy/block isolation tests |
| **9** | Roast Roulette, Group Roast (4–8), shareable battle cards, real-time vote updates, streaks & achievements | Feature-specific tests & performance checks |
| **10** | Full security/DB/AI/perf/accessibility/SEO/E2E audit and deployment preparation | Full suite (`tsc`, `lint`, unit/integration, Playwright E2E) passing |

---

## Phase 0 Discovery: Gaps, Risks & Constraints

1. **Greenfield Repository:** Only `.git/` existed at workspace initialization (`origin = https://github.com/tamjid-ca/AI-Roast-Battle.git`, unborn `main`). Phase 1 will scaffold Next.js cleanly in place.
2. **Local Database Tooling Absent:** Neither `mongod`, `mongosh`, nor `docker` is installed locally on this macOS host (`arm64`, Node `v26.7.0`).
   - **Mitigation:** Use MongoDB Atlas (`MONGODB_URI`) or install `mongodb-community` via Homebrew before Phase 2 runtime verification, and use `mongodb-memory-server` for deterministic automated integration tests.
3. **Standalone MongoDB Assumption:** Do not assume multi-document replica-set transactions are available; use unique indexes + conditional atomic updates + `PointLedger` idempotency keys.
4. **Auth.js v5 + Credentials Constraint:** Credentials login requires `session: { strategy: 'jwt' }`; mitigate stale JWT claims by querying DB `status`/`role` on sensitive mutations.
5. **Runtime Compatibility Check:** Node `v26.7.0` is active on this machine; verify native/prebuilt binary compatibility (`bcryptjs` pure JS avoids native `bcrypt` C++ build issues; verify `mongodb-memory-server` in Phase 2).
6. **OpenRouter Vision Verification:** Defer hard selection of `OPENROUTER_VISION_MODEL` until Phase 7 capability/pricing inspection on OpenRouter.
