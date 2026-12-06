"use client";

import * as React from "react";
import { Flame, Scale, ThumbsDown } from "lucide-react";
import { cn } from "cn";
import { useToast } from "@/components/ui/toast";
import type { VoteReaction } from "@/models/vote.model";

export interface VoteCounts {
  fire: number;
  mid: number;
  trash: number;
  total: number;
}

interface RoastReactionBarProps {
  roastId: string;
  initialCounts: VoteCounts;
  initialViewerReaction: VoteReaction | null;
  isOwner: boolean;
  isAuthenticated: boolean;
  onVoted?: (next: {
    voteCounts: VoteCounts;
    score: number;
    reaction: VoteReaction;
  }) => void;
}

const REACTION_ITEMS: Array<{
  key: VoteReaction;
  label: string;
  icon: typeof Flame;
  activeClass: string;
  idleClass: string;
}> = [
  {
    key: "fire",
    label: "Fire",
    icon: Flame,
    activeClass: "border-orange-500/60 bg-orange-500/20 text-orange-300",
    idleClass: "hover:border-orange-500/35 hover:text-orange-300",
  },
  {
    key: "mid",
    label: "Mid",
    icon: Scale,
    activeClass: "border-yellow-500/60 bg-yellow-500/20 text-yellow-300",
    idleClass: "hover:border-yellow-500/35 hover:text-yellow-300",
  },
  {
    key: "trash",
    label: "Trash",
    icon: ThumbsDown,
    activeClass: "border-zinc-500/60 bg-zinc-700/40 text-zinc-200",
    idleClass: "hover:border-white/25 hover:text-zinc-200",
  },
];

/** Interactive Fire / Mid / Trash reaction bar with single-vote and self-vote locks. */
export function RoastReactionBar({
  roastId,
  initialCounts,
  initialViewerReaction,
  isOwner,
  isAuthenticated,
  onVoted,
}: RoastReactionBarProps) {
  const { toast } = useToast();
  const [voteResult, setVoteResult] = React.useState<{
    roastId: string;
    counts: VoteCounts;
    reaction: VoteReaction;
  } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const counts =
    voteResult?.roastId === roastId ? voteResult.counts : initialCounts;
  const viewerReaction =
    voteResult?.roastId === roastId
      ? voteResult.reaction
      : initialViewerReaction;

  const handleVote = async (reaction: VoteReaction) => {
    if (!isAuthenticated) {
      toast({
        title: "Sign in required",
        description: "Sign in to cast Fire, Mid, or Trash votes.",
        variant: "error",
      });
      return;
    }

    if (isOwner) {
      toast({
        title: "Self-voting disabled",
        description: "You cannot vote on your own roast.",
        variant: "error",
      });
      return;
    }

    if (viewerReaction || submitting) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "roast",
          targetId: roastId,
          reaction,
        }),
      });

      const json = (await res.json()) as {
        data?: {
          reaction: VoteReaction;
          voteCounts: VoteCounts;
          score: number;
        };
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        toast({
          title: "Vote rejected",
          description: json.error?.message || "Could not record vote.",
          variant: "error",
        });
        return;
      }

      setVoteResult({
        roastId,
        counts: json.data.voteCounts,
        reaction: json.data.reaction,
      });
      onVoted?.({
        voteCounts: json.data.voteCounts,
        score: json.data.score,
        reaction: json.data.reaction,
      });
    } catch {
      toast({
        title: "Network error",
        description: "Failed to submit vote.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5 font-mono text-xs">
      {REACTION_ITEMS.map((item) => {
        const Icon = item.icon;
        const selected = viewerReaction === item.key;
        const locked = Boolean(viewerReaction) || isOwner || submitting;

        return (
          <button
            key={item.key}
            type="button"
            disabled={submitting || (isOwner && isAuthenticated) || Boolean(viewerReaction && !selected)}
            aria-pressed={selected}
            aria-label={`${item.label}: ${counts[item.key]}`}
            title={
              isOwner
                ? "Cannot vote on your own roast"
                : viewerReaction
                  ? `You voted ${viewerReaction}`
                  : `Vote ${item.label}`
            }
            onClick={() => void handleVote(item.key)}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? item.activeClass
                : "border-border bg-secondary/45 text-muted-foreground",
              !locked && item.idleClass,
              isOwner && "cursor-not-allowed opacity-75"
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            <span>{counts[item.key]}</span>
          </button>
        );
      })}
    </div>
  );
}
