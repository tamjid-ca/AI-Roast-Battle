import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { generateRoastBatchFromOpenRouter } from "@/lib/ai/openrouter";

function loadEnvLocal() {
  const envPath = path.resolve(import.meta.dirname, "../../.env.local");
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const eqIndex = line.indexOf("=");
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^"|"$/g, "");
    if (!process.env[key] && val) {
      process.env[key] = val;
    }
  }
}

describe("OpenRouter Live API Integration", () => {
  beforeAll(() => {
    loadEnvLocal();
  });

  it("generates 3-5 structured roasts from the configured OPENROUTER_MODEL", async () => {
    const result = await generateRoastBatchFromOpenRouter({
      sanitizedBio:
        "Full-stack developer who buys three domain names per weekend and still ships localhost screenshots.",
      style: "savage",
      intensity: "savage",
      count: 4,
    });

    expect(result.roasts.length).toBeGreaterThanOrEqual(3);
    expect(result.roasts.length).toBeLessThanOrEqual(5);
    expect(result.modelUsed).toBeTruthy();
    expect(result.tokenUsage.totalTokens).toBeGreaterThan(0);
    for (const item of result.roasts) {
      expect(item.angle.length).toBeGreaterThanOrEqual(2);
      expect(item.content.length).toBeGreaterThanOrEqual(12);
    }
  });
});
