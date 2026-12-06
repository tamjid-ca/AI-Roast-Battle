export const ROAST_STYLES = ["savage", "mild", "wholesome", "dark"] as const;
export type RoastStyle = (typeof ROAST_STYLES)[number];

export const ROAST_INTENSITIES = [
  "mild",
  "medium",
  "savage",
  "nuclear",
] as const;
export type RoastIntensity = (typeof ROAST_INTENSITIES)[number];

export interface RankTierDefinition {
  tier: string;
  title: string;
  minPoints: number;
}

export const RANK_TIERS: readonly RankTierDefinition[] = [
  { tier: "Apex Pyromaniac", title: "Untouchable", minPoints: 3000 },
  { tier: "Inferno", title: "Main Event", minPoints: 1500 },
  { tier: "Blaze", title: "Crowd Killer", minPoints: 700 },
  { tier: "Ember", title: "Heckler", minPoints: 300 },
  { tier: "Spark", title: "Benchwarmer", minPoints: 100 },
  { tier: "Kindling", title: "Fresh Meat", minPoints: 0 },
];

export const REACTION_SCORING = {
  fire: { points: 10, roastWeight: 3 },
  mid: { points: 2, roastWeight: 1 },
  trash: { points: -2, roastWeight: -1 },
} as const;

export const BATTLE_SCORING = {
  winBase: 50,
  streakBonusPerWin: 10,
  streakBonusCap: 50,
  draw: 20,
  participationLoss: 10,
} as const;

export const BADGE_THRESHOLDS = {
  crowdPleaserFireVotes: 25,
} as const;

/** Resolve the rank tier and title matching an all-time point balance. */
export function resolveRankForPoints(points: number): RankTierDefinition {
  const safePoints = Math.max(0, Math.floor(points));
  for (const entry of RANK_TIERS) {
    if (safePoints >= entry.minPoints) {
      return entry;
    }
  }
  return RANK_TIERS[RANK_TIERS.length - 1]!;
}

/** Calculate battle win rate percentage (0-100 rounded to one decimal place). */
export function computeWinRate(
  wins: number,
  losses: number,
  draws = 0
): number {
  const total = Math.max(0, wins) + Math.max(0, losses) + Math.max(0, draws);
  if (total === 0) return 0;
  return Math.round((Math.max(0, wins) / total) * 1000) / 10;
}
