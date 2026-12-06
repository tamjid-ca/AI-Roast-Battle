"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Loader2,
  Swords,
  Trophy,
} from "lucide-react";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState, StatusBanner } from "@/components/ui/feedback";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { LeaderboardPageDTO } from "@/services/leaderboard.service";

interface LeaderboardBoardProps {
  initialData: LeaderboardPageDTO;
}

/** Interactive All-Time & Seasonal Leaderboard board. */
export function LeaderboardBoard({ initialData }: LeaderboardBoardProps) {
  const [board, setBoard] = React.useState<LeaderboardPageDTO>(initialData);
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const loadLeaderboard = async (params: {
    scope: "all_time" | "season";
    seasonSlug?: string;
    page?: number;
  }) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const qs = new URLSearchParams({
        scope: params.scope,
        page: String(params.page ?? 1),
        limit: String(board.limit),
      });
      if (params.scope === "season" && params.seasonSlug) {
        qs.set("seasonSlug", params.seasonSlug);
      }

      const res = await fetch(`/api/leaderboard?${qs.toString()}`);
      const json = (await res.json()) as {
        data?: LeaderboardPageDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setErrorMessage(
          json.error?.message || "Could not load leaderboard rankings."
        );
        return;
      }
      setBoard(json.data);
    } catch {
      setErrorMessage("Network error while loading leaderboard.");
    } finally {
      setLoading(false);
    }
  };

  const podium = board.page === 1 ? board.entries.slice(0, 3) : [];
  const rest = board.page === 1 ? board.entries.slice(3) : board.entries;

  const seasonRange = `${new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(board.selectedSeason.startsAt))} – ${new Intl.DateTimeFormat(
    "en-US",
    {
      month: "short",
      day: "numeric",
      year: "numeric",
    }
  ).format(new Date(board.selectedSeason.endsAt))}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          value={board.scope}
          onValueChange={(value) =>
            void loadLeaderboard({
              scope: value as "all_time" | "season",
              seasonSlug: board.selectedSeason.slug,
              page: 1,
            })
          }
        >
          <TabsList className="bg-secondary">
            <TabsTrigger value="all_time">All-Time</TabsTrigger>
            <TabsTrigger value="season">Seasonal</TabsTrigger>
          </TabsList>
        </Tabs>

        {board.scope === "season" && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="ember">{board.selectedSeason.name}</Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {seasonRange}
            </span>
          </div>
        )}
      </div>

      {errorMessage && <StatusBanner variant="error" title={errorMessage} />}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card py-16 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
          Updating standings...
        </div>
      ) : board.entries.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="No ranked roasters yet"
          description={
            board.scope === "season"
              ? "Cast Fire, Mid, or Trash votes in the Arena to put the first points on the seasonal board."
              : "Register an account and earn community votes or battle wins to climb the leaderboard."
          }
          action={
            <Button asChild variant="flame" size="sm">
              <Link href="/arena">Enter the Arena</Link>
            </Button>
          }
        />
      ) : (
        <>
          {podium.length > 0 && (
            <div className="grid gap-4 md:grid-cols-3">
              {podium.map((entry) => (
                <Card
                  key={entry.userId}
                  className={
                    entry.rank === 1
                      ? "border-orange-500/50 bg-gradient-to-b from-orange-950/25 via-card to-card"
                      : "border-border bg-card"
                  }
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <Badge variant={entry.rank === 1 ? "ember" : "outline"}>
                        <Crown className="size-3" aria-hidden="true" />
                        Rank #{entry.rank}
                      </Badge>
                      <span className="font-mono text-sm font-bold text-orange-300">
                        {entry.points} pts
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="flex items-center gap-3">
                    <UserAvatar
                      src={entry.avatarUrl}
                      displayName={entry.displayName}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/u/${entry.username}`}
                        className="block truncate font-heading text-base font-bold text-foreground hover:text-orange-300"
                      >
                        {entry.displayName}
                      </Link>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        @{entry.username} · {entry.rankTier}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-400">
                        {entry.wins}W–{entry.losses}L ({entry.winRate}%) ·{" "}
                        {entry.totalRoastsCreated} roasts
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {rest.length > 0 && (
            <Card className="bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Standings</CardTitle>
                <CardDescription>
                  Ranked by points, battle wins, and published roasts.
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border p-0">
                {rest.map((entry) => (
                  <div
                    key={entry.userId}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-7 font-mono text-sm font-bold text-muted-foreground">
                        #{entry.rank}
                      </span>
                      <UserAvatar
                        src={entry.avatarUrl}
                        displayName={entry.displayName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/u/${entry.username}`}
                            className="truncate text-sm font-semibold text-foreground hover:text-orange-300"
                          >
                            @{entry.username}
                          </Link>
                          <Badge variant="outline" className="hidden sm:inline-flex">
                            {entry.rankTier}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          &ldquo;{entry.title}&rdquo; · {entry.wins}W–
                          {entry.losses}L ({entry.winRate}%)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 font-mono text-xs">
                      <span className="hidden items-center gap-1 text-muted-foreground sm:inline-flex">
                        <Swords className="size-3.5" aria-hidden="true" />
                        {entry.currentStreak} streak
                      </span>
                      <span className="font-semibold text-orange-300">
                        {entry.points} pts
                      </span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {board.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={board.page <= 1}
                onClick={() =>
                  void loadLeaderboard({
                    scope: board.scope,
                    seasonSlug: board.selectedSeason.slug,
                    page: board.page - 1,
                  })
                }
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                Previous
              </Button>
              <span className="font-mono text-xs text-muted-foreground">
                Page {board.page} of {board.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={board.page >= board.totalPages}
                onClick={() =>
                  void loadLeaderboard({
                    scope: board.scope,
                    seasonSlug: board.selectedSeason.slug,
                    page: board.page + 1,
                  })
                }
              >
                Next
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          )}
        </>
      )}

      <Card className="border-border bg-secondary/25">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 text-zinc-300">
            <Award className="size-4 text-orange-400" aria-hidden="true" />
            Points Ledger Rules
          </span>
          <div className="flex flex-wrap items-center gap-3 font-mono">
            <span className="inline-flex items-center gap-1 text-orange-300">
              <Flame className="size-3.5" aria-hidden="true" />
              Fire +10
            </span>
            <span className="text-yellow-300">Mid +2</span>
            <span>Trash -2 (min 0)</span>
            <span className="text-zinc-300">1v1 Win +50</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
