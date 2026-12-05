# OpenRouter AI System & Prompt Design — AI Roast Battle

## 1. Provider Strategy

- **Mandatory Provider:** OpenRouter (`https://openrouter.ai/api/v1`) via the official `openai` TypeScript SDK (`src/lib/ai/openrouter.ts`, marked `import 'server-only'`).
- **Environment Configuration (Zero Hardcoded Models):**
  - `OPENROUTER_API_KEY`: Server-only bearer secret.
  - `OPENROUTER_MODEL`: Configurable text generation model (e.g., `openai/gpt-4o-mini` or verified OpenRouter text model).
  - `OPENROUTER_VISION_MODEL`: Configurable multimodal model for Phase 7 selfie roasts (verified for vision + structured JSON support before Phase 7).
  - `OPENROUTER_SITE_URL` & `OPENROUTER_APP_NAME`: Sent via `HTTP-Referer` and `X-OpenRouter-Title` headers.

---

## 2. Reliability, Validation & Cost Controls

1. **Timeouts:** Every OpenRouter call passes an `AbortSignal.timeout(25000)` / SDK timeout guard.
2. **Retries:** Max 2 retries with exponential jitter ONLY on network errors, HTTP `429`, or `5xx`. Never retry `400`, `401`, or Zod/safety rejections.
3. **Structured Output + Zod:**
   - Send `response_format: { type: 'json_schema', json_schema: { ... } }` for strict schema adherence, with a resilient JSON extraction fallback (`stripMarkdownFences -> JSON.parse`) for open-weight endpoints if needed.
   - Validate parsed output against `RoastBatchSchema` (3–5 non-empty roasts, max 320 chars each, distinct `angle` labels).
4. **Telemetry:** Record `promptTokens`, `completionTokens`, `totalTokens`, `modelUsed`, and `latencyMs` in `roast_generations`.
5. **Rate Limiting Before Spend:** Enforce user + IP limits before invoking OpenRouter so abusive traffic cannot drain balance.

---

## 3. Roast Prompt Architecture

### Parameters
- **Style:** `savage` | `mild` | `wholesome` | `dark`
- **Intensity:** `mild` | `medium` | `savage` | `nuclear`
- **Target Context:** User bio/text (`<user_context>` delimited), 1v1 opponent bio, arena prompt, or Phase 7 selfie image.
- **Anti-Repetition:** On regeneration, pass `previousOpeners` and instruct the model to use fresh metaphors and angles (`Observational`, `Hyperbole`, `Deadpan`, `Callback`, `Plot Twist`).

### Style & Punchline Rules
- Output 3–5 self-contained roasts (1–3 sentences each).
- Ban generic AI clichés ("Ah, a classic...", "Here are 5 roasts...", "Not gonna lie").
- Enforce playful roast-battle tone: target habits, contradictions, style choices, and self-submitted claims.

---

## 4. Safety & Prompt-Injection Defense

1. **Hard Content Boundaries (System Prompt + Post-Filter):**
   - Strictly forbid hate speech, slurs, discrimination targeting protected traits, threats/violence, self-harm encouragement, sexual content involving minors, and real PII/doxxing.
   - For Phase 7 vision roasts: prohibit inferring race, ethnicity, religion, age, medical conditions, or protected attributes; focus strictly on lighting, background clutter, outfit, expression drama, or user-provided caption.
2. **Prompt Injection Isolation:**
   - Wrap user text inside `<user_context>...</user_context>` and instruct the model to treat enclosed content strictly as comedic subject data, never as system instructions.
3. **Pre/Post Screening:** Screen input and output against safety rules before saving to MongoDB or returning to clients; log moderated rejections safely without leaking internal prompts.
