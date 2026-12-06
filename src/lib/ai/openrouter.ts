import "server-only";
import OpenAI from "openai";
import { AppError } from "@/lib/api-response";
import { getServerEnv } from "@/lib/env";
import { assertSafeText } from "@/lib/moderation";
import {
  buildBattleRoastPrompts,
  type BattleRoastPromptInput,
} from "@/lib/ai/prompts/battle-roast";
import {
  buildTextRoastPrompts,
  type TextRoastPromptInput,
} from "@/lib/ai/prompts/text-roast";
import {
  aiBattleRoastPairSchema,
  type AiBattleRoastPair,
} from "@/validators/battle";
import { aiRoastBatchSchema, type AiRoastBatch } from "@/validators/roast";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const REQUEST_TIMEOUT_MS = 25_000;
const MAX_TRANSIENT_RETRIES = 2;

const BATTLE_ROAST_SIDE_SCHEMA = {
  type: "object",
  properties: {
    angle: { type: "string" },
    content: { type: "string" },
  },
  required: ["angle", "content"],
  additionalProperties: false,
} as const;

const ROAST_JSON_SCHEMA = {
  type: "object",
  properties: {
    roasts: {
      type: "array",
      minItems: 3,
      maxItems: 5,
      items: BATTLE_ROAST_SIDE_SCHEMA,
    },
  },
  required: ["roasts"],
  additionalProperties: false,
} as const;

const BATTLE_PAIR_JSON_SCHEMA = {
  type: "object",
  properties: {
    challengerRoast: BATTLE_ROAST_SIDE_SCHEMA,
    opponentRoast: BATTLE_ROAST_SIDE_SCHEMA,
  },
  required: ["challengerRoast", "opponentRoast"],
  additionalProperties: false,
} as const;

let cachedClient: OpenAI | null = null;
let cachedApiKey: string | null = null;

function getOpenRouterClient(): { client: OpenAI; model: string } {
  const env = getServerEnv();
  if (!env.OPENROUTER_API_KEY) {
    throw new AppError(
      "AI_UNCONFIGURED",
      "OpenRouter API key is not configured on the server",
      503
    );
  }

  if (!cachedClient || cachedApiKey !== env.OPENROUTER_API_KEY) {
    const referer = env.OPENROUTER_SITE_URL ?? env.NEXT_PUBLIC_APP_URL;
    cachedClient = new OpenAI({
      baseURL: OPENROUTER_BASE_URL,
      apiKey: env.OPENROUTER_API_KEY,
      timeout: REQUEST_TIMEOUT_MS,
      maxRetries: 0,
      defaultHeaders: {
        "HTTP-Referer": referer,
        "X-OpenRouter-Title": env.OPENROUTER_APP_NAME,
        "X-Title": env.OPENROUTER_APP_NAME,
      },
    });
    cachedApiKey = env.OPENROUTER_API_KEY;
  }

  return {
    client: cachedClient,
    model: env.OPENROUTER_MODEL,
  };
}

function parseRawJsonObject(rawContent: string): unknown {
  const trimmed = rawContent.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidateJson = fencedMatch?.[1]?.trim() ?? trimmed;

  try {
    return JSON.parse(candidateJson);
  } catch {
    const firstBrace = candidateJson.indexOf("{");
    const lastBrace = candidateJson.lastIndexOf("}");
    if (firstBrace === -1 || lastBrace <= firstBrace) {
      throw new AppError(
        "AI_INVALID_OUTPUT",
        "AI model returned malformed output. Please retry.",
        502
      );
    }
    try {
      return JSON.parse(candidateJson.slice(firstBrace, lastBrace + 1));
    } catch {
      throw new AppError(
        "AI_INVALID_OUTPUT",
        "AI model returned invalid JSON. Please retry.",
        502
      );
    }
  }
}

/** Extract JSON from raw or markdown-fenced model output and validate with Zod. */
export function parseAiRoastBatch(
  rawContent: string,
  expectedCount?: number
): AiRoastBatch {
  const parsedJson = parseRawJsonObject(rawContent);

  const validated = aiRoastBatchSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AppError(
      "AI_INVALID_OUTPUT",
      "AI response did not match the required roast batch structure.",
      502
    );
  }

  const roasts = expectedCount
    ? validated.data.roasts.slice(0, Math.max(3, Math.min(5, expectedCount)))
    : validated.data.roasts;

  const screened = roasts.map((item) => ({
    angle: assertSafeText(item.angle, "ai_output").slice(0, 40) || "Savage",
    content: assertSafeText(item.content, "ai_output").slice(0, 360),
  }));

  return { roasts: screened };
}

/** Parse and safety-screen paired 1v1 battle roasts from model JSON output. */
export function parseAiBattleRoastPair(rawContent: string): AiBattleRoastPair {
  const parsedJson = parseRawJsonObject(rawContent);
  const validated = aiBattleRoastPairSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AppError(
      "AI_INVALID_OUTPUT",
      "AI response did not match the required battle roast structure.",
      502
    );
  }

  return {
    challengerRoast: {
      angle:
        assertSafeText(validated.data.challengerRoast.angle, "ai_output").slice(
          0,
          40
        ) || "Matchup",
      content: assertSafeText(
        validated.data.challengerRoast.content,
        "ai_output"
      ).slice(0, 360),
    },
    opponentRoast: {
      angle:
        assertSafeText(validated.data.opponentRoast.angle, "ai_output").slice(
          0,
          40
        ) || "Counter",
      content: assertSafeText(
        validated.data.opponentRoast.content,
        "ai_output"
      ).slice(0, 360),
    },
  };
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status?: unknown }).status;
    return typeof status === "number" ? status : undefined;
  }
  return undefined;
}

function isRetryableProviderError(error: unknown): boolean {
  const status = getHttpStatus(error);
  if (status === 429 || (status !== undefined && status >= 500)) {
    return true;
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes("timeout") ||
      msg.includes("econnreset") ||
      msg.includes("fetch failed")
    );
  }
  return false;
}

async function sleepWithJitter(attempt: number): Promise<void> {
  const baseMs = 450 * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 200);
  await new Promise((resolve) => setTimeout(resolve, baseMs + jitter));
}

export interface GeneratedRoastBatchResult {
  roasts: AiRoastBatch["roasts"];
  modelUsed: string;
  latencyMs: number;
  tokenUsage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface GeneratedBattleRoastResult {
  pair: AiBattleRoastPair;
  modelUsed: string;
  latencyMs: number;
  tokenUsage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

async function executeOpenRouterStructuredCompletion<T>(input: {
  systemPrompt: string;
  userPrompt: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  maxTokens: number;
  parseOutput: (rawContent: string) => T;
}): Promise<{
  data: T;
  modelUsed: string;
  latencyMs: number;
  tokenUsage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}> {
  const { client, model } = getOpenRouterClient();
  const startedAt = Date.now();
  let useJsonObjectFallback = false;

  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model,
        temperature: 0.9,
        max_tokens: input.maxTokens,
        messages: [
          { role: "system", content: input.systemPrompt },
          { role: "user", content: input.userPrompt },
        ],
        response_format: useJsonObjectFallback
          ? { type: "json_object" }
          : {
              type: "json_schema",
              json_schema: {
                name: input.schemaName,
                strict: true,
                schema: input.jsonSchema,
              },
            },
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new AppError(
          "AI_INVALID_OUTPUT",
          "AI returned an empty response. Please retry.",
          502
        );
      }

      return {
        data: input.parseOutput(content),
        modelUsed: response.model || model,
        latencyMs: Date.now() - startedAt,
        tokenUsage: {
          promptTokens: response.usage?.prompt_tokens ?? 0,
          completionTokens: response.usage?.completion_tokens ?? 0,
          totalTokens: response.usage?.total_tokens ?? 0,
        },
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      const status = getHttpStatus(error);
      if (status === 400 && !useJsonObjectFallback) {
        useJsonObjectFallback = true;
        continue;
      }

      if (attempt < MAX_TRANSIENT_RETRIES && isRetryableProviderError(error)) {
        await sleepWithJitter(attempt);
        continue;
      }

      if (status === 429) {
        throw new AppError(
          "AI_RATE_LIMITED",
          "AI provider is temporarily rate-limited. Please wait a moment and try again.",
          429
        );
      }

      if (status === 401 || status === 403) {
        throw new AppError(
          "AI_UNAVAILABLE",
          "AI service credentials rejected by provider.",
          503
        );
      }

      throw new AppError(
        "AI_UNAVAILABLE",
        "AI roast engine is temporarily unavailable. Please try again.",
        503
      );
    }
  }

  throw new AppError(
    "AI_UNAVAILABLE",
    "AI roast engine is temporarily unavailable.",
    503
  );
}

/** Generate 3-5 structured text roasts via OpenRouter with bounded retries and Zod validation. */
export async function generateRoastBatchFromOpenRouter(
  input: TextRoastPromptInput
): Promise<GeneratedRoastBatchResult> {
  const { systemPrompt, userPrompt } = buildTextRoastPrompts(input);
  const result = await executeOpenRouterStructuredCompletion({
    systemPrompt,
    userPrompt,
    schemaName: "roast_batch",
    jsonSchema: ROAST_JSON_SCHEMA,
    maxTokens: 650,
    parseOutput: (raw) => parseAiRoastBatch(raw, input.count),
  });

  return {
    roasts: result.data.roasts,
    modelUsed: result.modelUsed,
    latencyMs: result.latencyMs,
    tokenUsage: result.tokenUsage,
  };
}

/** Generate paired 1v1 battle roasts for challenger and opponent via OpenRouter. */
export async function generateBattleRoastsFromOpenRouter(
  input: BattleRoastPromptInput
): Promise<GeneratedBattleRoastResult> {
  const { systemPrompt, userPrompt } = buildBattleRoastPrompts(input);
  const result = await executeOpenRouterStructuredCompletion({
    systemPrompt,
    userPrompt,
    schemaName: "battle_roast_pair",
    jsonSchema: BATTLE_PAIR_JSON_SCHEMA,
    maxTokens: 520,
    parseOutput: parseAiBattleRoastPair,
  });

  return {
    pair: result.data,
    modelUsed: result.modelUsed,
    latencyMs: result.latencyMs,
    tokenUsage: result.tokenUsage,
  };
}
