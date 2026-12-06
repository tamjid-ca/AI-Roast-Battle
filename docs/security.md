# Security, Moderation & Privacy — AI Roast Battle

## 1. Authentication & Session Model

- **Library:** Auth.js v5 (`next-auth`) + `@auth/mongodb-adapter` (`MongoClient` singleton).
- **Providers:** Credentials (email/username + password hashed with `bcryptjs` cost >= 12) + optional OAuth (Phase 2+).
- **Session Strategy:** Signed/encrypted JWT (`strategy: "jwt"` — mandatory when supporting Credentials provider in Auth.js v5).
- **Fresh Server Authority:** Sensitive mutations (`POST /api/battles`, `/api/votes`, `/api/admin/*`, profile edits, deletions) re-verify the user's `status === 'active'` and `role` from MongoDB rather than trusting stale JWT claims alone.

---

## 2. Authorization & IDOR Prevention

- Never trust client-supplied `userId`, `authorId`, `role`, `points`, or `rank`. Actor identity comes exclusively from `auth()`.
- Private roasts (`visibility: 'private'`) reject read access for anyone except `authorId` (and moderators when viewing a reported item).
- Deletion and edit operations enforce `resource.authorId === session.user.id` or `session.user.role in ['moderator', 'admin']`.

---

## 3. Voting, Points & Concurrency Integrity

- **Self-Vote Ban:** Server rejects votes where `voterId === roast.authorId` or `voterId` is a participant of the target battle.
- **Duplicate-Vote Prevention:** Unique compound index `{ voterId: 1, targetType: 1, targetId: 1 }` on `votes`. Concurrent requests fail deterministically on `E11000`.
- **Ledger Idempotency:** Every point mutation inserts a `PointLedger` document with a unique `idempotencyKey` before updating profile totals.

---

## 4. Rate Limiting

Enforced on the server via `rate_limits` (MongoDB TTL collection) keyed by `userId` and hashed IP:
- AI generation / regeneration: strict burst + daily cap (e.g., 10/hour per user in MVP)
- Voting & commenting: sliding/window cap to stop automated spam
- Auth registration / sign-in & reports: brute-force and abuse limits
- Upload signature endpoint: capped per user per hour

---

## 5. Media Upload Security (Cloudinary)

- `CLOUDINARY_API_SECRET` and `OPENROUTER_API_KEY` are strictly server-only.
- `POST /api/uploads/sign` never signs arbitrary client parameters; the server constructs `folder` (`ai-roast-battle/avatars/<userId>` or `ai-roast-battle/selfies/<userId>`), `allowed_formats` (`jpg,jpeg,png,webp`), max file size constraints (`2 MB` avatars / `5 MB` selfies), and safe transformations.
- Phase 7 selfie uploads require an explicit `consentConfirmed: true` flag explaining AI vision processing, enforce asset-prefix & bucket URL ownership validation, and support immediate deletion (`DELETE /api/uploads/[publicId]`) or ephemeral post-generation purge (`cloudinary.uploader.destroy`).

---

## 6. Moderation, Blocking & Headers

- **User Safety Controls:** Users can report roasts/comments/battles/users, block other users (filtered on the backend from feeds, comments, battle challenges, and notifications), and delete their own content/account.
- **Admin Moderation (`/admin/moderation`):** Protected by `role in ['moderator', 'admin']`. Actions (`hide`, `remove`, `suspend_user`, `dismiss`) are recorded on `reports` with reviewer ID and timestamp.
- **HTTP Headers:** Configure `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict CSP rules in `next.config.*`.
