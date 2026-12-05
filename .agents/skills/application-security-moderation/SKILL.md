---
name: application-security-moderation
description: >-
  Enforces authentication, server-side authorization, IDOR protection, rate limiting,
  upload security, privacy rules, and UGC moderation across AI Roast Battle. Use when
  implementing API routes, auth flows, voting, media uploads, or admin moderation.
---

# Application Security & Moderation

Apply these security invariants across every server route, action, and service in **AI Roast Battle**.

## Authentication & Authorization

1. **Never Trust Client Identity**: Derive `actorId` exclusively from server `auth()`. Reject or ignore client-supplied `userId`, `role`, `points`, or `rank`.
2. **Fresh DB Check on Sensitive Operations**: On moderation, account updates, battles, and admin routes, verify the user's current `role` and `status` (`active` vs `banned`/`suspended`) from MongoDB rather than trusting stale JWT claims alone.
3. **Ownership & Privacy Enforcement**:
   - Private roasts (`visibility === 'private'`) are readable only by `authorId` (and moderators on reported items).
   - Blocked users (`user_blocks`) must be filtered from feeds, profiles, battle challenges, and comments in backend services.

## Abuse, Concurrency & Point Integrity

- Enforce per-user and per-IP rate limits on AI generation, voting, commenting, reporting, auth endpoints, and upload signature generation.
- Prevent self-voting and duplicate votes via server checks + MongoDB unique index `{ voterId, targetType, targetId }`.
- Protect all point awards with `PointLedger` unique `idempotencyKey`.

## Media Upload & Moderation Safety

- Cloudinary signatures (`POST /api/uploads/sign`) must compute `folder`, `public_id` prefix, `allowed_formats`, and `max_bytes` strictly on the server for `session.user.id`. Never sign arbitrary client parameters.
- Require explicit consent confirmation for Phase 7 selfie uploads and delete Cloudinary assets via `cloudinary.uploader.destroy` when content or accounts are deleted.
- Sanitize user-generated text, enforce strict max lengths via Zod, and log moderation decisions in `reports`.
