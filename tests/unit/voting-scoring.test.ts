import { describe, expect, it } from "vitest";
import { REACTION_SCORING, resolveRankForPoints } from "@/lib/scoring";
import { castVoteSchema, leaderboardQuerySchema } from "@/validators/voting";

describe("Voting & Leaderboard Validators and Scoring", () => {
  it("validates cast vote payloads and leaderboard queries", () => {
    expect(
      castVoteSchema.safeParse({
        targetType: "roast",
        targetId: "66f1b2c3d4e5f6a7b8c9d0e1",
        reaction: "fire",
      }).success
    ).toBe(true);

    expect(
      castVoteSchema.safeParse({
        targetType: "roast",
        targetId: "66f1b2c3d4e5f6a7b8c9d0e1",
        reaction: "legendary",
      }).success
    ).toBe(false);

    const defaultQuery = leaderboardQuerySchema.parse({});
    expect(defaultQuery).toEqual({
      scope: "all_time",
      page: 1,
      limit: 25,
    });

    expect(
      leaderboardQuerySchema.safeParse({ scope: "season", limit: 100 }).success
    ).toBe(false);
  });

  it("enforces centralized reaction weights and exact rank progression boundaries", () => {
    expect(REACTION_SCORING.fire).toEqual({ points: 10, roastWeight: 3 });
    expect(REACTION_SCORING.mid).toEqual({ points: 2, roastWeight: 1 });
    expect(REACTION_SCORING.trash).toEqual({ points: -2, roastWeight: -1 });

    expect(resolveRankForPoints(-50).tier).toBe("Kindling");
    expect(resolveRankForPoints(99).tier).toBe("Kindling");
    expect(resolveRankForPoints(100).tier).toBe("Spark");
    expect(resolveRankForPoints(300).tier).toBe("Ember");
    expect(resolveRankForPoints(700).tier).toBe("Blaze");
    expect(resolveRankForPoints(1500).tier).toBe("Inferno");
    expect(resolveRankForPoints(3000).tier).toBe("Apex Pyromaniac");
  });
});
