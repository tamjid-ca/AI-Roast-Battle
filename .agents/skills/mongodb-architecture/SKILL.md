---
name: mongodb-architecture
description: >-
  Guides MongoDB and Mongoose schema design, connection pooling, Auth.js adapter
  coexistence, atomic counter/state transitions, and aggregation pipelines for AI Roast Battle.
  Use when designing collections, writing Mongoose models, indexes, repositories, or queries.
---

# MongoDB Architecture

All persistence in **AI Roast Battle** uses MongoDB via Mongoose (`src/lib/db/mongoose.ts`) and the native driver (`src/lib/db/mongo-client.ts` for `@auth/mongodb-adapter`).

## Connection & Model Conventions

1. **Singleton Pooling**: Cache both the Mongoose connection and native `MongoClient` promise on `globalThis` so Next.js HMR and serverless invocations never exhaust connection pools. Set `bufferCommands: false` on Mongoose.
2. **Safe Model Registration**: Always export models using `mongoose.models.ModelName || mongoose.model(...)` to survive Next.js fast refresh.
3. **Auth vs Profile Split**: Auth.js adapter manages `users`, `accounts`, `sessions`, and `verification_tokens`. Store game/social identity (`usernameLower`, `bio`, `roastPreference`, `stats`, `rankTier`, `badges`, `privacy`) in `profiles` keyed by unique `userId`.
4. **Timestamps & Projections**: Enable `{ timestamps: true }` on schemas. Use `.lean()` on read-only repository queries and explicit field projections to avoid leaking `passwordHash` or internal moderation fields.

## Concurrency & Integrity Without Multi-Document Transactions

Do **not** assume standalone MongoDB supports multi-document transactions. Ensure consistency using:

1. **Unique Indexes for Idempotency**:
   - Votes: unique `{ voterId: 1, targetType: 1, targetId: 1 }`
   - Follows: unique `{ followerId: 1, followingId: 1 }`
   - SavedRoasts: unique `{ userId: 1, roastId: 1 }`
   - Reports: unique `{ reporterId: 1, targetType: 1, targetId: 1 }`
   - PointLedger: unique `{ idempotencyKey: 1 }`
2. **Write First, Increment Second**: Insert the unique record (`Vote` or `PointLedger`); handle `E11000` cleanly as a conflict/no-op; only increment denormalized counters (`$inc`) after the unique insert succeeds.
3. **Atomic State Transitions**: Battle transitions (`pending_acceptance -> awaiting_submissions -> voting_open -> finalizing -> finalized`) MUST use conditional `findOneAndUpdate({ _id, status: expectedStatus }, { $set: { status: nextStatus } })`.

## Query & Pagination Standards

- Prefer cursor-based pagination (`createdAt` + `_id` or `score` + `_id`) on feeds, comments, and notifications; allow bounded offset pagination (`limit <= 50`) for leaderboards.
- Never execute N+1 queries in feed rendering: batch `$in` lookups or use `$lookup` aggregation stages.
- Document every new collection, field, and index in `docs/database-schema.md`.
