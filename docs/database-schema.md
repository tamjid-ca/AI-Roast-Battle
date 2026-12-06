# MongoDB Database Architecture — AI Roast Battle

## 1. Engine & Driver Strategy

- **Database:** MongoDB (6.x / 7.x / 8.x compatible).
- **Access Layer:**
  - **Mongoose** (`mongoose`) for domain schemas, validation, indexes, and typed repositories (`src/lib/db/mongoose.ts`).
  - **Official MongoDB Node Driver** (`mongodb`) cached `MongoClient` promise (`src/lib/db/mongo-client.ts`) exclusively for Auth.js `@auth/mongodb-adapter`.
- **Transaction Policy:** Do **not** assume standalone MongoDB supports multi-document transactions. All critical invariants (vote deduplication, point ledger integrity, battle finalization locking) are enforced via **single-document atomic operations (`findOneAndUpdate`, `$inc`) + unique compound indexes + idempotency keys**.

---

## 2. Entity Relationship Overview

```text
[users (Auth.js)] 1───1 [profiles]
       │                     │
       ├── 1..N ──▶ [roast_generations] ──0..1──▶ [roasts]
       │                                              │
       ├── 1..N ──▶ [roast_requests (Arena)] ◀──1..N──┤ (arena submissions)
       │                                              │
       ├── N..N ──▶ [battles] ◀──1..N── [battle_participants] ──0..1──▶ [roasts]
       │
       ├── 1..N ──▶ [votes] ───────────▶ (Roast OR Battle)
       ├── 1..N ──▶ [comments] ────────▶ (Roast OR Battle OR ArenaPrompt)
       ├── N..N ──▶ [follows] / [user_blocks] / [saved_roasts]
       ├── 1..N ──▶ [notifications]
       ├── 1..N ──▶ [reports]
       └── 1..N ──▶ [point_ledger] ──▶ [seasons] ──▶ [leaderboard_snapshots]
```

---

## 3. Collection Specifications

### 3.1 `users` (Auth.js + Core Auth Record)
- **Purpose:** Authentication identity, credentials hash, OAuth linkage, authorization role, and account suspension state.
- **Key Fields:** `_id`, `email` (unique lowercase), `emailVerified`, `passwordHash` (`select: false`), `role` (`'user' | 'moderator' | 'admin'`), `status` (`'active' | 'suspended' | 'deleted'`), `deletedAt?`, `createdAt`, `updatedAt`.
- **Indexes:** `{ email: 1 }` (unique), `{ status: 1, role: 1 }`.
- **Ownership / Isolation:** Never serialized directly to public endpoints; paired with `accounts` and `verification_tokens` managed by `@auth/mongodb-adapter`.

### 3.2 `profiles` (1:1 Social & Competitive Profile)
- **Purpose:** Decouples rich social/game state from Auth.js adapter mutations on `users`.
- **Key Fields:**
  - `userId` (ObjectId ref `users`, unique)
  - `username` (display casing, 3–24 chars `[a-zA-Z0-9_]`), `usernameLower` (unique lowercase)
  - `displayName` (max 40 chars), `bio` (max 150 chars)
  - `avatarUrl`, `avatarPublicId` (Cloudinary public ID for cleanup)
  - `roastPreference` (`'savage' | 'mild' | 'wholesome' | 'dark'`)
  - `privacy`: `{ profileVisibility: 'public' | 'followers_only', allowRandomBattles: boolean, allowFriendChallenges: boolean, showBattleHistory: boolean }`
  - `stats`: `{ totalRoastsReceived, totalRoastsCreated, battleWins, battleLosses, battleDraws, currentStreak, bestStreak, allTimePoints, seasonPoints }`
  - `rankTier`, `title`, `badges: string[]`
- **Indexes:** `{ userId: 1 }` (unique), `{ usernameLower: 1 }` (unique), `{ 'stats.allTimePoints': -1 }`, `{ 'stats.seasonPoints': -1 }`.

### 3.3 `roast_generations` (AI Generation Telemetry & Candidate Batches)
- **Purpose:** Stores every OpenRouter generation batch (3–5 candidate roasts), user selection, regeneration lineage, and token usage.
- **Key Fields:** `userId`, `targetType` (`'self_bio' | 'arena_target' | 'battle' | 'selfie' | 'roulette' | 'group'`), `targetUserId?`, `inputSummary` (sanitized max 400 chars), `mediaAsset?`: `{ publicId, secureUrl, consentConfirmed, retentionExpiresAt? }`, `intensity` (`'mild' | 'medium' | 'savage' | 'nuclear'`), `style` (`'savage' | 'mild' | 'wholesome' | 'dark'`), `modelUsed`, `candidates: [{ candidateId, content, angle, selected }]`, `selectedCandidateId?`, `regeneratedFromId?`, `regenerationCount`, `tokenUsage: { promptTokens, completionTokens, totalTokens }`, `latencyMs`, `status` (`'completed' | 'failed' | 'moderated'`), `createdAt`.
- **Indexes:** `{ userId: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`.

### 3.4 `roast_requests` (Public Roast Arena Prompts)
- **Purpose:** Represents a user putting themselves on the Public Roast Arena hot seat so others can submit roasts against them.
- **Key Fields:** `userId`, `promptText` (bio/prompt, max 300 chars), `preferredStyle`, `status` (`'open' | 'loss_accepted' | 'revenge_posted' | 'closed'`), `revengeRoastId?`, `roastCount`, `topRoastId?`, `moderationStatus` (`'active' | 'hidden' | 'removed'`), `createdAt`, `updatedAt`.
- **Indexes:** `{ status: 1, moderationStatus: 1, createdAt: -1 }`, `{ userId: 1, createdAt: -1 }`.

### 3.5 `roasts` (Published & Saved Roasts)
- **Purpose:** Canonical roast records across AI Generator, Public Arena, Revenge Roasts, Battle Roasts, and Selfie Roasts.
- **Key Fields:**
  - `authorId` (ObjectId ref `users`), `subjectUserId?` (target user being roasted)
  - `roastType` (`'ai_solo' | 'arena_roast' | 'revenge' | 'battle_roast' | 'selfie_roast'`)
  - `arenaRequestId?`, `battleId?`, `generationId?`, `parentRoastId?`
  - `content` (max 400 chars), `intensity`, `style`, `isAiGenerated`
  - `visibility` (`'public' | 'private' | 'battle_only'`)
  - `moderationStatus` (`'active' | 'flagged' | 'hidden' | 'removed'`)
  - `mediaAsset?`: `{ publicId, secureUrl, consentConfirmed, retentionExpiresAt? }` (Phase 7)
  - `voteCounts`: `{ fire: number, mid: number, trash: number, total: number }`
  - `score` (denormalized weighted score), `commentCount`, `saveCount`, `featuredDate?` (YYYY-MM-DD for Daily Roast of the Day)
- **Indexes:**
  - `{ visibility: 1, moderationStatus: 1, createdAt: -1 }` (Arena chronological feed)
  - `{ visibility: 1, moderationStatus: 1, score: -1, createdAt: -1 }` (Top feed)
  - `{ authorId: 1, visibility: 1, createdAt: -1 }` (User profile & private saved/created)
  - `{ arenaRequestId: 1, score: -1 }` (Top roasts per arena prompt)
  - `{ featuredDate: 1 }` (partial/sparse for Daily Roast of the Day)

### 3.6 `battles` & `battle_participants`
- **`battles`:**
  - Fields: `mode` (`'1v1_friend' | '1v1_random' | 'roulette' | 'group'`), `challengerId`, `opponentId?`, `inviteCode?`, `topicOrPrompt`, `intensity`, `style`, `status` (`'pending_acceptance' | 'awaiting_submissions' | 'voting_open' | 'finalizing' | 'finalized' | 'declined' | 'cancelled' | 'expired'`), `maxParticipants` (`2` for 1v1/roulette, `4..8` for group), `votingDurationHours` (default `24`), `acceptanceExpiresAt`, `votingStartsAt?`, `votingEndsAt?`, `finalizedAt?`, `finalizationStartedAt?`, `winnerUserId?`, `isDraw`, `totalVotes`, `commentCount`, `seasonId?`.
  - Indexes: `{ status: 1, votingEndsAt: 1 }`, `{ status: 1, createdAt: -1 }`, `{ challengerId: 1, createdAt: -1 }`, `{ opponentId: 1, status: 1 }`, `{ inviteCode: 1 }` (sparse unique).
- **`battle_participants`:**
  - Fields: `battleId`, `userId`, `role` (`'challenger' | 'opponent' | 'participant'`), `inviteStatus` (`'pending' | 'accepted' | 'declined'`), `submittedBio?`, `useProfileInfo`, `roastId?`, `roastContent?`, `voteCounts: { fire, mid, trash }`, `battleVoteScore`, `pointsAwarded`, `result` (`'pending' | 'win' | 'loss' | 'draw'`).
  - Indexes: `{ battleId: 1, userId: 1 }` (unique), `{ userId: 1, createdAt: -1 }`.

### 3.7 `votes`
- **Purpose:** Immutable/single-vote enforcement across roasts and battles.
- **Key Fields:** `voterId`, `targetType` (`'roast' | 'battle'`), `targetId`, `votedParticipantUserId?` (required when `targetType === 'battle'`), `reaction` (`'fire' | 'mid' | 'trash'`), `weight`, `pointsGranted`, `createdAt`.
- **Indexes:** `{ voterId: 1, targetType: 1, targetId: 1 }` (**UNIQUE** — prevents duplicate votes at DB level), `{ targetType: 1, targetId: 1, createdAt: -1 }`.

### 3.8 `comments`
- **Key Fields:** `targetType` (`'roast' | 'battle' | 'arena_request'`), `targetId`, `authorId`, `parentCommentId?`, `content` (max 500 chars), `moderationStatus` (`'active' | 'hidden' | 'removed'`), `createdAt`, `updatedAt`.
- **Indexes:** `{ targetType: 1, targetId: 1, moderationStatus: 1, createdAt: -1 }`, `{ authorId: 1, createdAt: -1 }`.

### 3.9 `follows`, `saved_roasts`, `user_blocks`
- **`follows`:** `{ followerId, followingId, createdAt }`. Unique `{ followerId: 1, followingId: 1 }`, `{ followingId: 1, createdAt: -1 }`.
- **`saved_roasts`:** `{ userId, roastId, createdAt }`. Unique `{ userId: 1, roastId: 1 }`, `{ userId: 1, createdAt: -1 }`.
- **`user_blocks`:** `{ blockerId, blockedId, createdAt }`. Unique `{ blockerId: 1, blockedId: 1 }`, `{ blockedId: 1 }`.

### 3.10 `notifications`
- **Key Fields:** `recipientId`, `actorId?`, `type`, `entityType`, `entityId`, `message`, `isRead`, `readAt?`, `createdAt`.
- **Indexes:** `{ recipientId: 1, isRead: 1, createdAt: -1 }`, `{ createdAt: 1 }` (optional TTL for very old read notifications in Phase 8+).

### 3.11 `reports`
- **Key Fields:** `reporterId`, `targetType`, `targetId`, `reason`, `details?`, `status` (`'pending' | 'reviewing' | 'resolved_action_taken' | 'resolved_dismissed'`), `reviewedBy?`, `resolutionNote?`, `reviewedAt?`.
- **Indexes:** `{ reporterId: 1, targetType: 1, targetId: 1 }` (unique), `{ status: 1, createdAt: 1 }`.

### 3.12 `seasons`, `point_ledger`, `leaderboard_snapshots`
- **`seasons`:** `slug` (unique), `name`, `startsAt`, `endsAt`, `status` (`'upcoming' | 'active' | 'completed'`), `rulesSnapshot`. Index: `{ status: 1, startsAt: -1 }`.
- **`point_ledger`:** `userId`, `seasonId?`, `delta`, `reason`, `sourceType`, `sourceId`, `idempotencyKey` (unique), `createdAt`. Indexes: `{ idempotencyKey: 1 }` (**UNIQUE**), `{ userId: 1, createdAt: -1 }`, `{ seasonId: 1, userId: 1 }`.
- **`leaderboard_snapshots`:** **One document per ranked user per snapshot** (`scope: 'all_time' | 'season'`, `seasonId?`, `snapshotKey`, `rank`, `userId`, `username`, `displayName`, `avatarUrl`, `points`, `wins`, `losses`, `winRate`, `rankTier`, `title`, `generatedAt`) to stay well under MongoDB's 16MB document limit and allow indexed cursor/page reads. Indexes: `{ scope: 1, seasonId: 1, snapshotKey: 1, rank: 1 }`, `{ scope: 1, seasonId: 1, snapshotKey: 1, userId: 1 }` (unique).

### 3.13 `rate_limits` (MVP Abuse Protection)
- **Key Fields:** `key` (unique, e.g., `gen:user:<id>:<bucket>`), `count`, `expiresAt`.
- **Indexes:** `{ key: 1 }` (unique), `{ expiresAt: 1 }` (`expireAfterSeconds: 0` TTL index).

---

## 4. Concurrency, Idempotency & Data Consistency

1. **Duplicate-Safe Voting:**
   - Server validates `voterId !== targetAuthorId` (and not a battle participant).
   - Server inserts `Vote` first; unique index `{ voterId, targetType, targetId }` rejects concurrent double-submits with `E11000`.
   - Only on successful insert does the service `$inc` `Roast.voteCounts` / `Roast.score` (or `BattleParticipant.voteCounts` + `Battle.totalVotes`) and insert a `PointLedger` entry keyed on `vote:<voteId>`.
2. **Atomic Battle Finalization:**
   - Triggered when `now >= votingEndsAt` on battle read/list or scheduled finalization endpoint.
   - Lock acquired via `Battle.findOneAndUpdate({ _id, status: 'voting_open', votingEndsAt: { $lte: now } }, { $set: { status: 'finalizing', finalizationStartedAt: now } })`.
   - Stale lock recovery: if `status === 'finalizing'` and `finalizationStartedAt < now - 60s`, another worker can recover cleanly.
   - Awards written to `PointLedger` with `idempotencyKey = "battle_finalize:" + battleId + ":" + userId` before flipping `Battle.status` to `'finalized'`.
3. **Denormalization & Reconciliation:**
   - `Profile.stats` and `Roast.voteCounts` are denormalized for fast feed/profile rendering without expensive `$lookup` + `$count` per card.
   - Periodic or admin-triggered reconciliation uses MongoDB aggregation pipelines over `point_ledger` and `votes` to recompute exact totals if drift ever occurs.

---

## 5. Data Lifecycle & Deletion Behavior

- **Soft Delete for Public Content:** Removing a roast or comment sets `moderationStatus = 'removed'` (and clears sensitive media) so replies/battle history references don't corrupt.
- **Cloudinary Cleanup:** Replacing an avatar or deleting a selfie roast invokes `cloudinary.uploader.destroy(publicId)` on the server. Phase 7 selfie uploads store `retentionExpiresAt` for automated purge.
- **Account Deletion:** Scrubs PII (`email`, `passwordHash`, `bio`), removes `follows`, `saved_roasts`, `notifications`, destroys Cloudinary avatar/selfie assets, marks `users.status = 'deleted'`, and anonymizes authored public battle artifacts as `[deleted_roaster]`.
