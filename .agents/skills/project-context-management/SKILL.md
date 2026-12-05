---
name: project-context-management
description: >-
  Maintains AI Roast Battle continuity across sessions via root Context.md,
  phase-gated delivery, and documentation synchronization. Use at the start of
  every session (especially on "Continue from Context.md") and before ending
  any development phase.
---

# Project Context Management

Follow this protocol at the start and end of every work session on **AI Roast Battle**.

## Session Resume Protocol ("Continue from Context.md")

1. Read `Context.md` at the repository root in full.
2. Run `git status -s` and `git log -n 5 --oneline` to verify repository state against `Context.md`.
3. Inspect existing code and files for the current or next pending phase rather than assuming docs match reality.
4. Check `docs/development-roadmap.md` to confirm phase scope and completion criteria.
5. Resume from the exact first item under **Next exact steps** in `Context.md`. Do not repeat completed phases or start the next phase early.

## Phase Completion Gate

Complete **one phase per turn**. Before stopping:

1. Review changed files (`git diff` / `git status`).
2. Run typecheck, lint, and phase tests (`npm run typecheck`, `npm run lint`, `npm test` once configured).
3. Update `Context.md` (all required sections: status, completed/current/pending work, architecture/DB/AI updates, files changed, exact verification command output, next exact steps, continuation instructions).
4. Update affected docs (`docs/architecture.md`, `docs/database-schema.md`, `docs/api.md`, `docs/ai-system.md`, `docs/security.md`, `.env.example`, `README.md`).
5. Report using the mandatory 7-part phase completion format and wait for user review.

## Continuity Rules

- Never place secrets, tokens, or API keys in `Context.md` or `docs/`.
- Never claim a test passed unless executed after the final edit.
- Record all deviations, user feedback, and unresolved risks explicitly in `Context.md`.
