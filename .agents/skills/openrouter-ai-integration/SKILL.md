---
name: openrouter-ai-integration
description: >-
  Implements server-only OpenRouter AI integrations using the OpenAI-compatible SDK,
  environment-driven model selection, Zod response validation, timeouts, and error handling.
  Use when building or updating AI services in src/lib/ai/ or testing OpenRouter endpoints.
---

# OpenRouter AI Integration

**OpenRouter is the mandatory AI provider.** Never integrate directly with OpenAI, Anthropic, or other model vendor endpoints.

## Client & Configuration Rules

1. **Server-Only Execution**: Place the OpenRouter client in `src/lib/ai/openrouter.ts` with `import 'server-only'`. Never expose `OPENROUTER_API_KEY` to client code or `NEXT_PUBLIC_*`.
2. **SDK Setup**: Use the `openai` npm package configured with:
   - `baseURL: 'https://openrouter.ai/api/v1'`
   - `apiKey: env.OPENROUTER_API_KEY`
   - `defaultHeaders: { 'HTTP-Referer': env.OPENROUTER_SITE_URL, 'X-OpenRouter-Title': env.OPENROUTER_APP_NAME }`
3. **No Hardcoded Models**: Always read `OPENROUTER_MODEL` (text) and `OPENROUTER_VISION_MODEL` (vision, Phase 7) from validated env config. Verify vision capabilities on OpenRouter before enabling multimodal calls.

## Reliability & Structured Output Rules

1. **Timeouts & Bounded Retries**: Apply explicit request timeouts (e.g., `25_000 ms`). Retry only transient `429` or `5xx` errors (max 2 attempts with jittered backoff); never retry `400`, `401`, or safety rejections.
2. **Strict Schema Validation**: Request structured JSON (`response_format` when supported by the configured model, with resilient JSON block extraction fallback) and validate every response with Zod before saving or returning.
3. **Token & Cost Telemetry**: Persist `promptTokens`, `completionTokens`, `totalTokens`, `modelUsed`, and `latencyMs` in `roast_generations` for cost visibility.
4. **Error Mapping**: Catch provider errors (`429`, timeout, malformed JSON, upstream outage) and map to clean domain errors (`AI_RATE_LIMITED`, `AI_UNAVAILABLE`, `AI_INVALID_OUTPUT`) without leaking raw provider payloads to clients.
5. **Pre-Generation Controls**: Enforce rate limits and safety checks *before* invoking OpenRouter to avoid wasted token spend.
