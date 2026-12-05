---
name: nextjs-fullstack-development
description: >-
  Enforces AI Roast Battle's Next.js App Router, strict TypeScript, service/repository
  layering, route handler conventions, and Tailwind v4 setup. Use when creating or
  modifying Next.js pages, layouts, Route Handlers, Server Actions, services, or API routes.
---

# Next.js Full-Stack Development

Use these project conventions for all Next.js App Router code in **AI Roast Battle**.

## Directory & Layer Boundaries

- `src/app/`: App Router routes (`(marketing)`, `(auth)`, `(app)`, `admin`, `api/*`). Keep route files thin.
- `src/components/`: UI primitives (`ui/`), layout shells (`layout/`), and domain components (`features/`). No direct DB, OpenRouter, or Cloudinary imports.
- `src/validators/`: Zod schemas shared across Route Handlers and Server Actions.
- `src/services/`: Business logic, state transitions, authorization checks, scoring, and external integrations.
- `src/repositories/`: MongoDB/Mongoose queries, aggregations, projections, and pagination.
- `src/models/`: Mongoose schemas and TypeScript document types.
- `src/lib/`: Env validation, DB singletons, Auth.js config, OpenRouter client, Cloudinary client, rate limiter.

## Runtime & Route Handler Rules

1. **Node.js Runtime by Default**: Route Handlers execute on the Node.js runtime automatically; do **not** declare `export const runtime = 'nodejs'` when `cacheComponents: true` is enabled in `next.config.ts` (Next.js 16 rejects segment `runtime` exports under `cacheComponents`). Never import Mongoose into Edge `src/proxy.ts`.
2. **Cache Components (`cacheComponents: true`)**: Next.js 16 enables `cacheComponents` and `partialPrefetching`. Any Server Component performing request-time dynamic reads (`auth()`, `cookies()`, uncached DB queries) MUST wrap the dynamic subtree in `<Suspense>` so prerendering succeeds.
3. **Validate at the Boundary**: Parse request body, query params, and route params with Zod before invoking a service.
4. **Consistent API Envelope**:
   - Success: `{ data: ..., meta?: { nextCursor?, total?, page? } }`
   - Error: `{ error: { code: string, message: string, details?: unknown } }`
5. **Server Components by Default**: Fetch initial read-only data in Server Components via `services`/`repositories`; opt into `'use client'` only for interactive controls, forms, Framer Motion animations, and optimistic UI.
6. **Strict TypeScript**: Avoid `any`. Prefer `unknown` + Zod narrowing or explicit domain types. Run `npm run typecheck` after changes.
