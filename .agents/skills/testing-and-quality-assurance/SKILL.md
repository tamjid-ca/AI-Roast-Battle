---
name: testing-and-quality-assurance
description: >-
  Defines phase-by-phase testing strategy, test layers, static checks, and verification
  discipline for AI Roast Battle. Use when writing tests, verifying a phase, or reviewing
  business logic, API routes, voting integrity, and AI response validation.
---

# Testing and Quality Assurance

Every completed phase must pass static checks and targeted automated tests before updating `Context.md`.

## Verification Stack

- **Type Checking**: `npx tsc --noEmit` (strict mode, zero errors).
- **Linting**: `npm run lint`.
- **Unit & Integration Tests**: Vitest (configured in Phase 1/2) covering:
  - Zod validators & OpenRouter structured output parsing (mocked SDK + optional live OpenRouter integration check when `OPENROUTER_API_KEY` is configured).
  - Centralized scoring, rank tier progression, and badge logic.
  - Vote deduplication, self-vote rejection, and atomic battle state transitions.
  - Auth/ownership/IDOR checks on Route Handlers and Services.
- **Database Integration**: Use `mongodb-memory-server` (or dedicated test `MONGODB_URI_TEST`) to verify Mongoose unique indexes (`E11000`), aggregations, and battle finalization concurrency without mocking away MongoDB invariants.
- **UI / E2E**: Playwright smoke tests (added progressively) for core journeys (auth, roast generation, battle voting, leaderboard).

## Reporting Discipline

- Never report a test or check as passing unless you executed it after the final edit and observed all assertions pass.
- State exact scope when tests use mocked OpenRouter responses vs live credentials.
