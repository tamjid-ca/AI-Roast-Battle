import { Flame, Scale, ThumbsDown } from "lucide-react";
import type { BattleMode, BattleStatus } from "@/models/battle.model";
import type { VoteReaction } from "@/models/vote.model";

export const BATTLE_STATUS_META: Record<
  BattleStatus,
  { label: string; className: string }
> = {
  pending_acceptance: {
    label: "Pending Accept",
    className: "border-amber-500/35 bg-amber-500/10 text-amber-300",
  },
  awaiting_submissions: {
    label: "Awaiting Bios",
    className: "border-orange-500/35 bg-orange-500/15 text-orange-300",
  },
  voting_open: {
    label: "Voting Open",
    className: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
  },
  finalizing: {
    label: "Finalizing",
    className: "border-zinc-500/40 bg-zinc-700/30 text-zinc-200",
  },
  finalized: {
    label: "Finalized",
    className: "border-red-500/35 bg-red-500/15 text-red-300",
  },
  declined: {
    label: "Declined",
    className: "border-white/10 bg-zinc-900 text-zinc-400",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-white/10 bg-zinc-900 text-zinc-400",
  },
  expired: {
    label: "Expired",
    className: "border-white/10 bg-zinc-900 text-zinc-500",
  },
};

export const BATTLE_MODE_LABELS: Record<BattleMode, string> = {
  "1v1_friend": "Friend Challenge",
  "1v1_random": "Random Match",
  roulette: "Roast Roulette",
  group: "Group Battle",
};

export const BATTLE_REACTION_ITEMS: Array<{
  key: VoteReaction;
  label: string;
  weightText: string;
  icon: typeof Flame;
  activeClass: string;
  idleClass: string;
}> = [
  {
    key: "fire",
    label: "Fire",
    weightText: "+3",
    icon: Flame,
    activeClass: "border-orange-500/60 bg-orange-500/20 text-orange-300",
    idleClass: "hover:border-orange-500/35 hover:text-orange-300",
  },
  {
    key: "mid",
    label: "Mid",
    weightText: "+1",
    icon: Scale,
    activeClass: "border-yellow-500/60 bg-yellow-500/20 text-yellow-300",
    idleClass: "hover:border-yellow-500/35 hover:text-yellow-300",
  },
  {
    key: "trash",
    label: "Trash",
    weightText: "-2",
    icon: ThumbsDown,
    activeClass: "border-zinc-500/60 bg-zinc-700/40 text-zinc-200",
    idleClass: "hover:border-white/25 hover:text-zinc-200",
  },
];

/** Format remaining time until a battle deadline for display on cards and detail views. */
export function formatBattleCountdown(
  targetIso: string | null,
  referenceMs: number
): string {
  if (!targetIso) return "Scheduled";
  const diffMs = new Date(targetIso).getTime() - referenceMs;
  if (diffMs <= 0) return "Ended — ready to finalize";

  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${days}d ${remHours}h left`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m left`;
  }
  return `${Math.max(1, minutes)}m left`;
}

/** Extract standardized API data payload or throw meaningful message. */
export async function parseBattleApiResponse<T>(res: Response): Promise<T> {
  const payload = (await res.json()) as {
    ok?: boolean;
    data?: T;
    error?: { message?: string };
  };

  if (!res.ok || !payload.ok || payload.data === undefined) {
    throw new Error(payload.error?.message ?? "Request failed");
  }
  return payload.data;
}
