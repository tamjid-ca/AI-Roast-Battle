import { describe, expect, it } from "vitest";
import { parseAiGroupBattleRoasts } from "@/lib/ai/openrouter";
import { buildGroupBattleRoastPrompts } from "@/lib/ai/prompts/group-roast";
import {
  battleListQuerySchema,
  createBattleSchema,
  respondBattleSchema,
} from "@/validators/battle";

describe("Phase 9 Roast Roulette, Group Battle Validators & AI Group Prompts", () => {
  it("validates roulette and 4-8 player group battle schemas", () => {
    expect(
      createBattleSchema.safeParse({
        mode: "roulette",
      }).success
    ).toBe(true);

    expect(
      createBattleSchema.safeParse({
        mode: "group",
        maxParticipants: 4,
      }).success
    ).toBe(true);

    expect(
      createBattleSchema.safeParse({
        mode: "group",
        maxParticipants: 8,
      }).success
    ).toBe(true);

    expect(
      createBattleSchema.safeParse({
        mode: "group",
        maxParticipants: 3,
      }).success
    ).toBe(false);

    expect(
      createBattleSchema.safeParse({
        mode: "group",
        maxParticipants: 9,
      }).success
    ).toBe(false);

    expect(respondBattleSchema.safeParse({ action: "start" }).success).toBe(
      true
    );

    const groupQuery = battleListQuerySchema.parse({ mode: "group" });
    expect(groupQuery.mode).toBe("group");
  });

  it("builds delimited group roast prompts and parses AI group output safely", () => {
    const prompts = buildGroupBattleRoastPrompts({
      topicOrPrompt: "Who is banned from planning vacations?",
      style: "savage",
      intensity: "savage",
      participants: [
        { username: "alex", displayName: "Alex", roastMaterial: "Uses Excel for beach trips" },
        { username: "blair", displayName: "Blair", roastMaterial: "Forgets passport twice" },
        { username: "casey", displayName: "Casey", roastMaterial: "Sleeps past flights" },
        { username: "devon", displayName: "Devon", roastMaterial: "Packs 9 pairs of shoes" },
      ],
    });

    expect(prompts.systemPrompt).toContain("4 fighters (alex, blair, casey, devon)");
    expect(prompts.userPrompt).toContain("<participant_list>");
    expect(prompts.userPrompt).toContain('username="alex"');

    const parsed = parseAiGroupBattleRoasts(
      JSON.stringify({
        roasts: [
          {
            username: "@Alex",
            angle: "Deadpan",
            content: "You built a Gantt chart just to order tacos at the airport.",
          },
          {
            username: "blair",
            angle: "Hyperbole",
            content: "TSA knows your name better than your own family does.",
          },
          {
            username: "casey",
            angle: "Observational",
            content: "Your alarm clock is purely decorative before noon.",
          },
          {
            username: "devon",
            angle: "Callback",
            content: "Checked two suitcases for a 48-hour weekend motel stay.",
          },
        ],
      }),
      4
    );

    expect(parsed.roasts).toHaveLength(4);
    expect(parsed.roasts[0]?.username).toBe("alex");
  });
});
