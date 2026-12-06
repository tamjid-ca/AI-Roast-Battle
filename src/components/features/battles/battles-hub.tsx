"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Dices,
  Flame,
  KeyRound,
  Loader2,
  Shuffle,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  EmptyState,
  RoastCardSkeleton,
  StatusBanner,
} from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import {
  ROAST_INTENSITIES,
  ROAST_STYLES,
  type RoastIntensity,
  type RoastStyle,
} from "@/lib/scoring";
import type { EnrichedBattleDTO } from "@/services/battle.service";
import {
  BATTLE_MODE_LABELS,
  BATTLE_STATUS_META,
  formatBattleCountdown,
  parseBattleApiResponse,
} from "@/components/features/battles/battle-shared";

interface BattlesHubProps {
  currentUserId: string | null;
  initialBattles: EnrichedBattleDTO[];
  initialCursor: string | null;
  initialHasMore: boolean;
  initialServerNowMs: number;
}

type FeedTab = "all" | "voting_open" | "group" | "roulette" | "finalized" | "mine";

export function BattlesHub({
  currentUserId,
  initialBattles,
  initialCursor,
  initialHasMore,
  initialServerNowMs,
}: BattlesHubProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isAuthenticated = Boolean(currentUserId);

  const [tab, setTab] = React.useState<FeedTab>("all");
  const [battles, setBattles] = React.useState(initialBattles);
  const [cursor, setCursor] = React.useState(initialCursor);
  const [hasMore, setHasMore] = React.useState(initialHasMore);
  const [loadingTab, setLoadingTab] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [nowMs, setNowMs] = React.useState(initialServerNowMs);

  // Create battle dialog state
  const [createOpen, setCreateOpen] = React.useState(false);
  const [mode, setMode] = React.useState<
    "1v1_friend" | "1v1_random" | "roulette" | "group"
  >("1v1_friend");
  const [opponentUsername, setOpponentUsername] = React.useState("");
  const [topicOrPrompt, setTopicOrPrompt] = React.useState(
    "Who gets humiliated worse by the AI?"
  );
  const [style, setStyle] = React.useState<RoastStyle>("savage");
  const [intensity, setIntensity] = React.useState<RoastIntensity>("savage");
  const [votingDurationHours, setVotingDurationHours] = React.useState(24);
  const [maxParticipants, setMaxParticipants] = React.useState(4);
  const [creating, setCreating] = React.useState(false);
  const [spinningRoulette, setSpinningRoulette] = React.useState(false);

  // Invite code lookup state
  const [inviteInput, setInviteInput] = React.useState("");
  const [joiningCode, setJoiningCode] = React.useState(false);

  React.useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const buildFeedParams = (targetTab: FeedTab, nextCursor?: string) => {
    const params = new URLSearchParams({ limit: "12" });
    if (nextCursor) params.set("cursor", nextCursor);
    if (targetTab === "mine") {
      params.set("scope", "mine");
    } else if (targetTab === "group" || targetTab === "roulette") {
      params.set("mode", targetTab);
    } else if (targetTab !== "all") {
      params.set("status", targetTab);
    }
    return params;
  };

  const fetchTabBattles = async (nextTab: FeedTab) => {
    setTab(nextTab);
    if (nextTab === "mine" && !isAuthenticated) {
      setBattles([]);
      setCursor(null);
      setHasMore(false);
      return;
    }

    setLoadingTab(true);
    try {
      const params = buildFeedParams(nextTab);
      const res = await fetch(`/api/battles?${params.toString()}`);
      const data = await parseBattleApiResponse<{
        items: EnrichedBattleDTO[];
        nextCursor: string | null;
        hasMore: boolean;
      }>(res);
      setBattles(data.items);
      setCursor(data.nextCursor);
      setHasMore(data.hasMore);
    } catch (error) {
      toast({
        title: "Could not load battles",
        description: error instanceof Error ? error.message : "Retry shortly",
        variant: "error",
      });
    } finally {
      setLoadingTab(false);
    }
  };

  const handleLoadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = buildFeedParams(tab, cursor);
      const res = await fetch(`/api/battles?${params.toString()}`);
      const data = await parseBattleApiResponse<{
        items: EnrichedBattleDTO[];
        nextCursor: string | null;
        hasMore: boolean;
      }>(res);
      setBattles((prev) => [...prev, ...data.items]);
      setCursor(data.nextCursor);
      setHasMore(data.hasMore);
    } catch (error) {
      toast({
        title: "Failed to load more battles",
        description: error instanceof Error ? error.message : "Retry shortly",
        variant: "error",
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSpinRoulette = async () => {
    if (!isAuthenticated) {
      toast({
        title: "Sign in required",
        description: "Sign in to enter Roast Roulette.",
        variant: "error",
      });
      return;
    }
    setSpinningRoulette(true);
    try {
      const res = await fetch("/api/battles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "roulette",
          style: "savage",
          intensity: "savage",
          votingDurationHours: 24,
        }),
      });
      const created = await parseBattleApiResponse<EnrichedBattleDTO>(res);
      toast({
        title:
          created.status === "awaiting_submissions"
            ? "Roast Roulette matched!"
            : "Spinning Roast Roulette...",
        description: "Entering battle room now.",
        variant: "success",
      });
      router.push(`/battles/${created.id}`);
    } catch (error) {
      toast({
        title: "Roulette failed",
        description: error instanceof Error ? error.message : "Try again",
        variant: "error",
      });
    } finally {
      setSpinningRoulette(false);
    }
  };

  const handleCreateBattle = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast({
        title: "Sign in required",
        description: "Create an account or sign in to start a battle.",
        variant: "error",
      });
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/battles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          opponentUsername:
            mode === "1v1_friend" && opponentUsername.trim().length > 0
              ? opponentUsername.trim().replace(/^@/, "")
              : undefined,
          topicOrPrompt:
            topicOrPrompt.trim().length >= 3 ? topicOrPrompt.trim() : undefined,
          style,
          intensity,
          votingDurationHours,
          ...(mode === "group" ? { maxParticipants } : {}),
        }),
      });

      const created = await parseBattleApiResponse<EnrichedBattleDTO>(res);
      setCreateOpen(false);
      setBattles((prev) => [created, ...prev]);
      toast({
        title: created.inviteCode
          ? `Invite code ${created.inviteCode} created`
          : "Battle challenge sent",
        description: created.inviteCode
          ? "Share the link or code with your friend to accept."
          : "Opening battle room...",
        variant: "success",
      });
      router.push(`/battles/${created.id}`);
    } catch (error) {
      toast({
        title: "Could not start battle",
        description: error instanceof Error ? error.message : "Try again",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleLookupInvite = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = inviteInput.trim().toUpperCase();
    if (!cleaned) return;
    setJoiningCode(true);
    try {
      const res = await fetch(
        `/api/battles?inviteCode=${encodeURIComponent(cleaned)}`
      );
      const data = await parseBattleApiResponse<{
        items: EnrichedBattleDTO[];
      }>(res);
      const found = data.items[0];
      if (!found) {
        toast({
          title: "Invite code not found",
          description: "Double-check the 8-character code and try again.",
          variant: "error",
        });
        return;
      }
      router.push(`/battles/${found.id}?inviteCode=${encodeURIComponent(cleaned)}`);
    } catch (error) {
      toast({
        title: "Lookup failed",
        description: error instanceof Error ? error.message : "Try again",
        variant: "error",
      });
    } finally {
      setJoiningCode(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-zinc-950/80 p-4 sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={handleLookupInvite}
          className="flex flex-1 items-center gap-2 sm:max-w-sm"
        >
          <div className="relative flex-1">
            <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500" />
            <Input
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
              placeholder="Enter friend invite code..."
              aria-label="Friend invite code"
              className="pl-9 font-mono uppercase"
              maxLength={16}
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            disabled={joiningCode || inviteInput.trim().length < 4}
          >
            {joiningCode ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              "Join"
            )}
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={spinningRoulette}
            onClick={() => void handleSpinRoulette()}
            className="gap-2 border-orange-500/40 bg-orange-500/10 text-orange-200 hover:bg-orange-500/20"
          >
            {spinningRoulette ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Dices className="size-4 text-orange-400" />
            )}
            Roast Roulette
          </Button>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-gradient-to-r from-orange-500 to-red-600 text-white hover:from-orange-400 hover:to-red-500">
                <Swords className="size-4" />
                Create Battle
              </Button>
            </DialogTrigger>
            <DialogContent className="border-white/10 bg-zinc-950 text-zinc-100 sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Launch a Roast Battle</DialogTitle>
                <DialogDescription>
                  Start a 1v1 friend/random duel, spin Roast Roulette, or host
                  a 4–8 player Group Roast lobby.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreateBattle} className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: "1v1_friend", label: "Friend 1v1", icon: Users },
                    { key: "1v1_random", label: "Random 1v1", icon: Shuffle },
                    { key: "roulette", label: "Roast Roulette", icon: Dices },
                    { key: "group", label: "Group (4–8)", icon: Flame },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = mode === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setMode(
                            item.key as
                              | "1v1_friend"
                              | "1v1_random"
                              | "roulette"
                              | "group"
                          )
                        }
                        className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                          active
                            ? "border-orange-500/60 bg-orange-500/15 text-orange-300"
                            : "border-white/10 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <Icon className="size-4" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {mode === "1v1_friend" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="opponent-username">
                      Friend Username (optional — leave blank for Invite Code)
                    </Label>
                    <Input
                      id="opponent-username"
                      value={opponentUsername}
                      onChange={(e) => setOpponentUsername(e.target.value)}
                      placeholder="@username (optional)"
                      maxLength={25}
                    />
                  </div>
                ) : mode === "group" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="group-max-players">
                      Group Size (4–8 Contenders)
                    </Label>
                    <select
                      id="group-max-players"
                      value={maxParticipants}
                      onChange={(e) =>
                        setMaxParticipants(Number(e.target.value))
                      }
                      className="h-9 w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 text-sm text-zinc-100 outline-none focus:border-orange-500"
                    >
                      {[4, 5, 6, 7, 8].map((n) => (
                        <option key={n} value={n}>
                          {n} Contenders
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <StatusBanner
                    variant="info"
                    title={
                      mode === "roulette"
                        ? "Surprise Roast Roulette"
                        : "Random Matchmaking"
                    }
                    description={
                      mode === "roulette"
                        ? "Instantly pairs you into an open Roulette duel or starts a surprise prompt lobby."
                        : "Random Match joins an open lobby automatically if available, or invites an eligible fighter with random battles enabled."
                    }
                  />
                )}

              <div className="space-y-1.5">
                <Label htmlFor="battle-topic">Battle Theme / Prompt</Label>
                <Input
                  id="battle-topic"
                  value={topicOrPrompt}
                  onChange={(e) => setTopicOrPrompt(e.target.value)}
                  placeholder="Who survives a roast of their weekend habits?"
                  minLength={3}
                  maxLength={200}
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="battle-style">Style</Label>
                  <select
                    id="battle-style"
                    value={style}
                    onChange={(e) => setStyle(e.target.value as RoastStyle)}
                    className="h-9 w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 text-sm text-zinc-100 outline-none focus:border-orange-500"
                  >
                    {ROAST_STYLES.map((item) => (
                      <option key={item} value={item}>
                        {item.charAt(0).toUpperCase() + item.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="battle-intensity">Heat</Label>
                  <select
                    id="battle-intensity"
                    value={intensity}
                    onChange={(e) =>
                      setIntensity(e.target.value as RoastIntensity)
                    }
                    className="h-9 w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 text-sm text-zinc-100 outline-none focus:border-orange-500"
                  >
                    {ROAST_INTENSITIES.map((item) => (
                      <option key={item} value={item}>
                        {item.charAt(0).toUpperCase() + item.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="voting-hours">Voting Window</Label>
                  <select
                    id="voting-hours"
                    value={votingDurationHours}
                    onChange={(e) =>
                      setVotingDurationHours(Number(e.target.value))
                    }
                    className="h-9 w-full rounded-md border border-white/10 bg-zinc-900 px-2.5 text-sm text-zinc-100 outline-none focus:border-orange-500"
                  >
                    <option value={6}>6 hours</option>
                    <option value={12}>12 hours</option>
                    <option value={24}>24 hours</option>
                    <option value={48}>48 hours</option>
                    <option value={72}>72 hours</option>
                  </select>
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="submit"
                  disabled={creating}
                  className="w-full gap-2 bg-gradient-to-r from-orange-500 to-red-600 text-white"
                >
                  {creating ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Flame className="size-4" />
                  )}
                  Launch Battle
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => fetchTabBattles(v as FeedTab)}>
        <TabsList className="flex-wrap border border-white/10 bg-zinc-950">
          <TabsTrigger value="all">All Battles</TabsTrigger>
          <TabsTrigger value="voting_open">Voting Open</TabsTrigger>
          <TabsTrigger value="group">Group (4–8)</TabsTrigger>
          <TabsTrigger value="roulette">Roulette</TabsTrigger>
          <TabsTrigger value="finalized">Finalized</TabsTrigger>
          <TabsTrigger value="mine">My Battles</TabsTrigger>
        </TabsList>

        <TabsContent value={tab} className="mt-4">
          {loadingTab ? (
            <div className="grid gap-4 md:grid-cols-2">
              <RoastCardSkeleton />
              <RoastCardSkeleton />
            </div>
          ) : tab === "mine" && !isAuthenticated ? (
            <EmptyState
              icon={Swords}
              title="Sign in to track your battles"
              description="Challenge friends, respond to pending invites, and review your win streak once signed in."
              action={
                <Button asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
              }
            />
          ) : battles.length === 0 ? (
            <EmptyState
              icon={Swords}
              title="No matchups found in this view"
              description="Start a 1v1 friend challenge or random matchup to spark the next showdown."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {battles.map((battle) => {
                const statusMeta = BATTLE_STATUS_META[battle.status];
                const challenger =
                  battle.participants.find((p) => p.role === "challenger") ??
                  battle.participants[0];
                const opponent = battle.participants.find(
                  (p) => p.role === "opponent"
                );
                const deadlineIso =
                  battle.status === "voting_open"
                    ? battle.votingEndsAt
                    : battle.acceptanceExpiresAt;

                return (
                  <Card
                    key={battle.id}
                    className="flex flex-col border-white/10 bg-zinc-950/90 transition hover:border-orange-500/35"
                  >
                    <CardHeader className="space-y-2 pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge className={statusMeta.className}>
                            {statusMeta.label}
                          </Badge>
                          <Badge
                            variant="outline"
                            className="border-white/10 text-zinc-400"
                          >
                            {BATTLE_MODE_LABELS[battle.mode]}
                          </Badge>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                          <Clock className="size-3.5 text-orange-400" />
                          {battle.status === "finalized"
                            ? `${battle.totalVotes} votes`
                            : formatBattleCountdown(deadlineIso, nowMs)}
                        </span>
                      </div>
                      <CardTitle className="line-clamp-1 text-base text-zinc-100">
                        {battle.topicOrPrompt}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-2 text-xs uppercase tracking-wide text-zinc-500">
                        <span>{battle.style}</span>
                        <span>·</span>
                        <span>{battle.intensity} heat</span>
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="flex-1 space-y-3">
                      {battle.mode === "group" ? (
                        <div className="space-y-2 rounded-lg border border-white/10 bg-zinc-900/60 p-3">
                          <div className="flex items-center justify-between text-xs text-zinc-300">
                            <span className="font-medium text-orange-300">
                              Group Roster
                            </span>
                            <span className="font-mono">
                              {battle.participants.length}/
                              {battle.maxParticipants} fighters
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {battle.participants.map((member) => (
                              <Badge
                                key={member.userId}
                                variant="outline"
                                className="border-white/10 bg-zinc-950 text-[11px]"
                              >
                                @{member.profile?.username ?? "fighter"}
                                {battle.status === "voting_open" ||
                                battle.status === "finalized"
                                  ? ` · ${member.battleVoteScore}`
                                  : ""}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg border border-white/10 bg-zinc-900/60 p-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <UserAvatar
                              src={challenger?.profile?.avatarUrl}
                              displayName={
                                challenger?.profile?.displayName ?? "Challenger"
                              }
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-zinc-100">
                                {challenger?.profile?.displayName ?? "Challenger"}
                              </p>
                              <p className="truncate text-xs text-zinc-400">
                                @{challenger?.profile?.username ?? "fighter"}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-center px-1">
                            <span className="font-mono text-xs font-bold text-orange-400">
                              VS
                            </span>
                            {battle.status === "voting_open" ||
                            battle.status === "finalized" ? (
                              <span className="font-mono text-[11px] text-zinc-400">
                                {challenger?.battleVoteScore ?? 0} :{" "}
                                {opponent?.battleVoteScore ?? 0}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex min-w-0 items-center justify-end gap-2.5 text-right">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-zinc-100">
                                {opponent?.profile?.displayName ?? "Open Slot"}
                              </p>
                              <p className="truncate text-xs text-zinc-400">
                                {opponent?.profile
                                  ? `@${opponent.profile.username}`
                                  : "Awaiting opponent"}
                              </p>
                            </div>
                            <UserAvatar
                              src={opponent?.profile?.avatarUrl}
                              displayName={
                                opponent?.profile?.displayName ?? "Open Slot"
                              }
                              size="sm"
                            />
                          </div>
                        </div>
                      )}

                      {battle.status === "finalized" ? (
                        <div className="flex items-center gap-2 rounded-md border border-orange-500/20 bg-orange-500/10 px-3 py-1.5 text-xs text-orange-200">
                          <Trophy className="size-3.5 text-orange-400" />
                          {battle.isDraw ? (
                            <span>Declared a Draw (+20 pts each)</span>
                          ) : (
                            <span>
                              Winner:{" "}
                              <strong>
                                @
                                {battle.participants.find(
                                  (p) => p.userId === battle.winnerUserId
                                )?.profile?.username ?? "champion"}
                              </strong>
                            </span>
                          )}
                        </div>
                      ) : challenger?.roastContent ? (
                        <p className="line-clamp-2 text-xs italic text-zinc-400">
                          &ldquo;{challenger.roastContent}&rdquo;
                        </p>
                      ) : null}
                    </CardContent>

                    <CardFooter className="border-t border-white/5 pt-3">
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="ml-auto gap-1.5 text-orange-300 hover:bg-orange-500/10 hover:text-orange-200"
                      >
                        <Link href={`/battles/${battle.id}`}>
                          Enter Battle Room
                          <ArrowRight className="size-3.5" />
                        </Link>
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}

          {hasMore && !loadingTab ? (
            <div className="mt-6 flex justify-center">
              <Button
                variant="outline"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Load More Battles
              </Button>
            </div>
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}
