# API Contracts — AI Roast Battle

All API routes live under `src/app/api/**` and execute on the default Node.js runtime.

## 1. Conventions

- **Auth:** Session resolved via `auth()` from `src/lib/auth.ts` and DB-checked via `requireActiveSession()` in `src/lib/auth-guards.ts`. Protected endpoints return `401 UNAUTHORIZED` if missing or `403 ACCOUNT_INACTIVE` if suspended/deleted.
- **Validation:** Every `POST`/`PUT`/`PATCH`/`DELETE` body and query string is parsed via Zod (`src/validators/`). Invalid payloads return `400 VALIDATION_ERROR`.
- **Standard Response Envelopes:**
  ```json
  // Success
  { "data": {}, "meta": { "nextCursor": "...", "hasMore": true } }

  // Error
  { "error": { "code": "RATE_LIMITED", "message": "Too many requests", "details": {} } }
  ```

---

## 2. Phase-by-Phase Endpoints

### Phase 2 — Auth & Profiles
| Method & Path | Auth | Purpose |
| :--- | :---: | :--- |
| `GET, POST /api/auth/[...nextauth]` | Public | Auth.js v5 route handler |
| `POST /api/auth/register` | Public (rate-limited) | Email/password sign-up + initial `Profile` creation |
| `GET /api/profiles/[username]` | Optional | Public profile (enforces `followers_only` restriction) |
| `GET, PATCH /api/profiles/me` | Required | Fetch or update displayName, bio, roastPreference, privacy |
| `PUT, DELETE /api/profiles/me/avatar` | Required | Save owned Cloudinary avatar URL/publicId or delete avatar + destroy asset |
| `POST /api/uploads/sign` | Required (rate-limited) | Server-enforced Cloudinary signed upload params (avatars / Phase 7 selfies) |

### Phase 3 — AI Roast Generator
| Method & Path | Auth | Purpose |
| :--- | :---: | :--- |
| `POST /api/roasts/generate` | Required (rate-limited) | Generate 3–5 roasts via OpenRouter from bio/text, style & intensity |
| `POST /api/roasts/regenerate` | Required (rate-limited) | Regenerate distinct roasts linked to `regeneratedFromId` (max 5 per chain) |
| `GET, POST /api/roasts` | Required | List authenticated user's saved/published roasts or save chosen candidate |
| `GET, PATCH, DELETE /api/roasts/[id]` | Optional / Owner | Fetch visibility-checked roast, toggle `public`/`private`, or soft-delete |

### Phase 4 — Public Arena & Roasts
| Method & Path | Auth | Purpose |
| :--- | :---: | :--- |
| `GET /api/arena/feed` | Optional | Cursor-paginated feed (`sort=recent|top`, filters out blocked users) |
| `GET, POST /api/arena/requests` | Optional / Required | List hot-seat prompts or submit self to Public Roast Arena hot seat |
| `GET /api/arena/requests/[id]` | Optional | Hot-seat detail + submitted roasts (respects blocks) |
| `POST /api/arena/requests/[id]/roasts` | Required (rate-limited) | Submit community roast against an open hot-seat prompt |
| `GET, POST /api/roasts/[id]/comments` | Optional / Required | Cursor-paginated comments + add comment |
| `POST /api/reports` | Required (rate-limited) | Duplicate-safe report (`roast`, `comment`, `battle`, `user`, `arena_request`) |
| `POST, DELETE /api/users/[id]/block` | Required | Block or unblock a user (enforced across feeds, requests, comments, profiles) |

### Phase 5 — Voting & Leaderboards
| Method & Path | Auth | Purpose |
| :--- | :---: | :--- |
| `POST /api/votes` | Required (rate-limited) | Cast `fire` / `mid` / `trash` vote on a roast or battle side |
| `GET /api/leaderboard` | Public | All-time or active/past seasonal leaderboard (`scope=all_time|season`) |

### Phase 6 — One-versus-One Battles
| Method & Path | Auth | Purpose |
| :--- | :---: | :--- |
| `GET /api/battles` | Optional | Discover active/voting/completed battles |
| `POST /api/battles` | Required (rate-limited) | Create 1v1 friend challenge or random matchmaking request |
| `POST /api/battles/[id]/respond` | Required (Opponent) | Accept or decline battle invitation |
| `POST /api/battles/[id]/submit` | Required (Participant) | Submit bio/profile consent -> triggers AI battle roast pair when both ready |
| `GET /api/battles/[id]` | Optional | Battle detail + lazy finalization if `votingEndsAt` elapsed |
| `POST /api/battles/[id]/finalize` | Internal/Authenticated | Trigger deterministic atomic finalization once deadline passes |

### Phase 7 — Image Uploads & Vision Roasting
| Method & Path | Auth | Purpose |
| :--- | :---: | :--- |
| `POST /api/roasts/generate-vision` | Required (rate-limited) | Generate 3–5 roasts from consented Cloudinary selfie URL via `OPENROUTER_VISION_MODEL` |
| `DELETE /api/uploads/[publicId]` | Required (Owner) | Delete user-owned Cloudinary image |

### Phase 8 — Social Features
| Method & Path | Auth | Purpose |
| :--- | :---: | :--- |
| `POST, DELETE /api/users/[id]/follow` | Required | Follow or unfollow a user |
| `GET /api/users/[id]/followers` / `following` | Optional | Paginated follower/following lists |
| `POST, DELETE /api/roasts/[id]/save` | Required | Bookmark or unbookmark a roast |
| `GET /api/roasts/saved` | Required | Cursor-paginated bookmarked roasts for signed-in user |
| `POST /api/arena/requests/[id]/revenge` | Required (OP) | Accept loss or publish Revenge Roast |
| `GET, POST /api/battles/[id]/comments` | Optional / Required | Cursor-paginated ringside battle comments & posting |
| `GET, PATCH /api/notifications` | Required | Cursor-paginated notifications + mark read |
| `GET /api/arena/roast-of-the-day` | Public | Current Daily Roast of the Day |

### Phase 4+ / 10 — Admin Moderation & Operations
| Method & Path | Auth | Purpose |
| :--- | :---: | :--- |
| `GET /api/admin/reports` | Moderator/Admin | Paginated report queue |
| `PATCH /api/admin/reports/[id]` | Moderator/Admin | Resolve report (`hide_content`, `remove_content`, `suspend_user`, `dismiss`) |
| `GET /api/health` | Public (`no-store`) | Live MongoDB ping & non-secret server/AI/Cloudinary readiness probe (`200` / `503`) |

> **Global Error Mapping:** Malformed JSON bodies map deterministically to `400 INVALID_JSON` (`parseJsonBody` / `handleApiError`), and malformed Mongoose ObjectId casts map to `400 INVALID_ID`.
