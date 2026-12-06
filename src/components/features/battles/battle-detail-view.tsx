"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Swords,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  ReportDialogButton,
} from "@/components/features/moderation/report-block-actions";
import { ShareableCardDialog } from "@/components/features/social/shareable-card-dialog";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import type { VoteReaction } from "@/models/vote.model";
import type {
  EnrichedBattleDTO,
  EnrichedBattleParticipantDTO,
} from "@/services/battle.service";
import type { EnrichedCommentDTO } from "@/services/comment.service";
import {
  BATTLE_MODE_LABELS,
  BATTLE_REACTION_ITEMS,
  BATTLE_STATUS_META,
  formatBattleCountdown,
  parseBattleApiResponse,
} from "@/components/features/battles/battle-shared";

interface BattleDetailViewProps {
  currentUserId: string | null;
  initialBattle: EnrichedBattleDTO;
  initialInviteCode?: string;
  initialServerNowMs: number;
  initialComments?: EnrichedCommentDTO[];
  initialCommentsCursor?: string | null;
  initialCommentsHasMore?: boolean;
}

export function BattleDetailView({
  currentUserId,
  initialBattle,
  initialInviteCode,
  initialServerNowMs,
  initialComments = [],
  initialCommentsCursor = null,
  initialCommentsHasMore = false,
}: BattleDetailViewProps) {
  const { toast } = useToast();
  const isAuthenticated = Boolean(currentUserId);

  const [battle, setBattle] = React.useState(initialBattle);
  const [nowMs, setNowMs] = React.useState(initialServerNowMs);
  const [submittingBio, setSubmittingBio] = React.useState(false);

  const [comments, setComments] = React.useState(initialComments);
  const [commentsCursor, setCommentsCursor] = React.useState(
    initialCommentsCursor
  );
  const [commentsHasMore, setCommentsHasMore] = React.useState(
    initialCommentsHasMore
  );
  const [commentText, setCommentText] = React.useState("");
  const [postingComment, setPostingComment] = React.useState(false);
  const [loadingComments, setLoadingComments] = React.useState(false);
  const [responding, setResponding] = React.useState(false);
  const [finalizing, setFinalizing] = React.useState(false);
  const [votingParticipantId, setVotingParticipantId] = React.useState<
    string | null
  >(null);

  const viewerParticipant = React.useMemo(
    () =>
      currentUserId
        ? battle.participants.find((p) => p.userId === currentUserId) ?? null
        : null,
    [battle.participants, currentUserId]
  );

  const [bioText, setBioText] = React.useState(
    viewerParticipant?.submittedBio ?? ""
  );
  const [useProfileInfo, setUseProfileInfo] = React.useState(
    viewerParticipant?.useProfileInfo ?? true
  );

  React.useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  // Lightweight live-voting & lobby auto-refresh while battle is active and tab is visible.
  React.useEffect(() => {
    const isLiveStatus =
      battle.status === "pending_acceptance" ||
      battle.status === "awaiting_submissions" ||
      battle.status === "voting_open" ||
      battle.status === "finalizing";
    if (!isLiveStatus) return;

    const interval = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const params = initialInviteCode
        ? `?inviteCode=${encodeURIComponent(initialInviteCode)}`
        : "";
      void fetch(`/api/battles/${battle.id}${params}`)
        .then((res) => (res.ok ? parseBattleApiResponse<EnrichedBattleDTO>(res) : null))
        .then((fresh) => {
          if (fresh) {
            setBattle(fresh);
            setNowMs(Date.now());
          }
        })
        .catch(() => {});
    }, 10_000);

    return () => clearInterval(interval);
  }, [battle.id, battle.status, initialInviteCode]);

  const statusMeta = BATTLE_STATUS_META[battle.status];
  const acceptedCount = battle.participants.filter(
    (p) => p.inviteStatus === "accepted"
  ).length;
  const canJoinGroup =
    isAuthenticated &&
    battle.mode === "group" &&
    battle.status === "pending_acceptance" &&
    !battle.isViewerParticipant &&
    acceptedCount < battle.maxParticipants;

  const canStartGroupEarly =
    isAuthenticated &&
    battle.mode === "group" &&
    battle.status === "pending_acceptance" &&
    battle.challengerId === currentUserId &&
    acceptedCount >= 4;

  const canRespond =
    canJoinGroup ||
    (isAuthenticated &&
      battle.mode !== "group" &&
      battle.status === "pending_acceptance" &&
      battle.challengerId !== currentUserId &&
      (battle.opponentId === currentUserId || battle.opponentId === null));

  const canFinalizeNow =
    isAuthenticated &&
    (battle.status === "voting_open" || battle.status === "finalizing") &&
    Boolean(battle.votingEndsAt) &&
    new Date(battle.votingEndsAt!).getTime() <= nowMs;

  const canVote =
    isAuthenticated &&
    battle.status === "voting_open" &&
    !battle.isViewerParticipant &&
    !battle.viewerVote &&
    Boolean(battle.votingEndsAt) &&
    new Date(battle.votingEndsAt!).getTime() > nowMs;

  const handleRespond = async (action: "accept" | "decline" | "start") => {
    setResponding(true);
    try {
      const res = await fetch(`/api/battles/${battle.id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          inviteCode: initialInviteCode || battle.inviteCode || undefined,
        }),
      });
      const updated = await parseBattleApiResponse<EnrichedBattleDTO>(res);
      setBattle(updated);
      toast({
        title:
          action === "start"
            ? "Group submissions opened!"
            : action === "accept"
              ? battle.mode === "group"
                ? "Joined group battle lobby!"
                : "Challenge accepted — submit your roast bio!"
              : "Challenge declined",
        variant: action === "decline" ? "default" : "success",
      });
    } catch (error) {
      toast({
        title: "Response failed",
        description: error instanceof Error ? error.message : "Try again",
        variant: "error",
      });
    } finally {
      setResponding(false);
    }
  };

  const handleSubmitBio = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmittingBio(true);
    try {
      const res = await fetch(`/api/battles/${battle.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio: bioText.trim().length > 0 ? bioText.trim() : undefined,
          useProfileInfo,
        }),
      });
      const updated = await parseBattleApiResponse<EnrichedBattleDTO>(res);
      setBattle(updated);
      toast({
        title:
          updated.status === "voting_open"
            ? "AI battle roasts generated — community voting is live!"
            : "Bio submitted — waiting on opponent",
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Submission failed",
        description: error instanceof Error ? error.message : "Try again",
        variant: "error",
      });
    } finally {
      setSubmittingBio(false);
    }
  };

  const handleCastBattleVote = async (
    participantUserId: string,
    reaction: VoteReaction
  ) => {
    setVotingParticipantId(participantUserId);
    try {
      const res = await fetch("/api/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "battle",
          targetId: battle.id,
          votedParticipantUserId: participantUserId,
          reaction,
        }),
      });

      const result = await parseBattleApiResponse<{
        votedParticipantUserId: string;
        reaction: VoteReaction;
        participantVoteCounts: EnrichedBattleParticipantDTO["voteCounts"];
        participantBattleVoteScore: number;
        totalVotes: number;
      }>(res);

      setBattle((prev) => ({
        ...prev,
        totalVotes: result.totalVotes,
        viewerVote: {
          votedParticipantUserId: result.votedParticipantUserId,
          reaction: result.reaction,
        },
        participants: prev.participants.map((p) =>
          p.userId === result.votedParticipantUserId
            ? {
                ...p,
                voteCounts: result.participantVoteCounts,
                battleVoteScore: result.participantBattleVoteScore,
              }
            : p
        ),
      }));

      toast({
        title: "Vote locked in",
        description: "One vote per battle is recorded permanently.",
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Could not submit vote",
        description: error instanceof Error ? error.message : "Try again",
        variant: "error",
      });
    } finally {
      setVotingParticipantId(null);
    }
  };

  const handleFinalize = async () => {
    setFinalizing(true);
    try {
      const res = await fetch(`/api/battles/${battle.id}/finalize`, {
        method: "POST",
      });
      const updated = await parseBattleApiResponse<EnrichedBattleDTO>(res);
      setBattle(updated);
      toast({
        title: updated.isDraw ? "Battle finalized as a Draw" : "Winner crowned!",
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Finalization failed",
        description: error instanceof Error ? error.message : "Try again",
        variant: "error",
      });
    } finally {
      setFinalizing(false);
    }
  };

  const handleCopyInviteLink = async () => {
    if (!battle.inviteCode) return;
    const url = `${window.location.origin}/battles/${battle.id}?inviteCode=${battle.inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({
        title: `Copied invite link (${battle.inviteCode})`,
        variant: "success",
      });
    } catch {
      toast({ title: "Clipboard blocked", variant: "error" });
    }
  };

  const handlePostComment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isAuthenticated || commentText.trim().length < 2) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/battles/${battle.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentText.trim() }),
      });
      const created = await parseBattleApiResponse<EnrichedCommentDTO>(res);
      setComments((prev) => [created, ...prev]);
      setBattle((prev) => ({ ...prev, commentCount: prev.commentCount + 1 }));
      setCommentText("");
      toast({ title: "Comment posted", variant: "success" });
    } catch (error) {
      toast({
        title: "Could not post comment",
        description: error instanceof Error ? error.message : "Try again",
        variant: "error",
      });
    } finally {
      setPostingComment(false);
    }
  };

  const handleLoadMoreComments = async () => {
    if (!commentsCursor || loadingComments) return;
    setLoadingComments(true);
    try {
      const res = await fetch(
        `/api/battles/${battle.id}/comments?cursor=${encodeURIComponent(commentsCursor)}&limit=20`
      );
      const json = (await res.json()) as {
        data?: EnrichedCommentDTO[];
        meta?: { nextCursor?: string | null; hasMore?: boolean };
      };
      if (!res.ok || !json.data) return;
      setComments((prev) => [...prev, ...json.data!]);
      setCommentsCursor(json.meta?.nextCursor ?? null);
      setCommentsHasMore(Boolean(json.meta?.hasMore));
    } finally {
      setLoadingComments(false);
    }
  };

  const deadlineIso =
    battle.status === "voting_open"
      ? battle.votingEndsAt
      : battle.acceptanceExpiresAt;

  const fighterSlots: Array<EnrichedBattleParticipantDTO | null> =
    battle.mode === "group"
      ? battle.participants
      : [
          battle.participants.find((p) => p.role === "challenger") ?? null,
          battle.participants.find((p) => p.role === "opponent") ?? null,
        ];

  return (
    <div className="space-y-6">
      <Card className="border-white/10 bg-zinc-950/90">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={statusMeta.className}>
                {statusMeta.label}
              </Badge>
              <Badge variant="outline" className="border-white/10 text-zinc-300">
                {BATTLE_MODE_LABELS[battle.mode]}
              </Badge>
              <Badge variant="outline" className="border-white/10 text-zinc-400">
                {battle.style} · {battle.intensity}
              </Badge>
              {battle.mode === "group" ? (
                <Badge variant="outline" className="border-white/10 font-mono text-zinc-300">
                  {acceptedCount}/{battle.maxParticipants} fighters
                </Badge>
              ) : null}
              {battle.status === "voting_open" ? (
                <Badge className="border-emerald-500/35 bg-emerald-500/15 text-emerald-300">
                  Live Voting
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-zinc-900 px-3 py-1 text-xs text-zinc-300">
                <Clock className="size-3.5 text-orange-400" />
                {battle.status === "finalized"
                  ? `${battle.totalVotes} community votes`
                  : formatBattleCountdown(deadlineIso, nowMs)}
              </span>

              <ShareableCardDialog
                payload={{
                  kind: "battle",
                  topic: battle.topicOrPrompt,
                  modeLabel: BATTLE_MODE_LABELS[battle.mode],
                  statusLabel: statusMeta.label,
                  totalVotes: battle.totalVotes,
                  fighters: battle.participants.map((p) => ({
                    handle: p.profile?.username ?? "fighter",
                    displayName: p.profile?.displayName ?? "Fighter",
                    roast: p.roastContent ?? "",
                    angle: p.roastAngle ?? "Showdown",
                    score: p.battleVoteScore,
                    isWinner:
                      battle.status === "finalized" &&
                      !battle.isDraw &&
                      battle.winnerUserId === p.userId,
                  })),
                  sharePath: `/battles/${battle.id}`,
                }}
              />

              <ReportDialogButton
                targetType="battle"
                targetId={battle.id}
                isAuthenticated={isAuthenticated}
              />
            </div>
          </div>

          <CardTitle className="text-2xl text-zinc-100">
            {battle.topicOrPrompt}
          </CardTitle>
          <CardDescription>
            Voting window: {battle.votingDurationHours} hours ·{" "}
            {battle.totalVotes} recorded community votes
          </CardDescription>
        </CardHeader>

        {battle.inviteCode && battle.status === "pending_acceptance" ? (
          <CardContent className="border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-orange-500/30 bg-orange-500/10 p-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-orange-300">
                  Friend Invite Code
                </p>
                <p className="font-mono text-lg font-bold text-white">
                  {battle.inviteCode}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopyInviteLink}
                className="gap-1.5 border-orange-500/40 text-orange-200 hover:bg-orange-500/20"
              >
                <Copy className="size-3.5" />
                Copy Invite Link
              </Button>
            </div>
          </CardContent>
        ) : null}
      </Card>

      {canStartGroupEarly ? (
        <Card className="border-orange-500/35 bg-orange-500/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-orange-200">
              <Swords className="size-5 text-orange-400" />
              Ready to Launch Group Submissions ({acceptedCount}/
              {battle.maxParticipants})
            </CardTitle>
            <CardDescription className="text-zinc-300">
              At least 4 contenders have joined. Launch now to collect bios, or
              wait for up to {battle.maxParticipants} fighters.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              onClick={() => handleRespond("start")}
              disabled={responding}
              className="gap-2 bg-gradient-to-r from-orange-500 to-red-600 text-white"
            >
              {responding ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              Start Bio Submissions Now
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {canRespond ? (
        <Card className="border-orange-500/35 bg-orange-500/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-orange-200">
              <Swords className="size-5 text-orange-400" />
              {battle.mode === "group"
                ? `Join Group Roast Lobby (${acceptedCount}/${battle.maxParticipants})`
                : "You Are Challenged"}
            </CardTitle>
            <CardDescription className="text-zinc-300">
              {battle.mode === "group"
                ? "Grab a seat in this 4–8 fighter circle before the host launches submissions."
                : "Accept to enter the bio submission round, or decline to close this invitation."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => handleRespond("accept")}
              disabled={responding}
              className="gap-2 bg-gradient-to-r from-orange-500 to-red-600 text-white"
            >
              {responding ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              {battle.mode === "group" ? "Join Group Battle" : "Accept Battle"}
            </Button>
            {battle.mode !== "group" && battle.opponentId === currentUserId ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => handleRespond("decline")}
                disabled={responding}
                className="gap-2"
              >
                <XCircle className="size-4" />
                Decline
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {battle.status === "awaiting_submissions" &&
      viewerParticipant &&
      viewerParticipant.inviteStatus === "accepted" ? (
        <Card className="border-orange-500/30 bg-zinc-950/90">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="size-5 text-orange-400" />
              {viewerParticipant.hasSubmitted
                ? "Submission Locked — Awaiting Opponent"
                : "Submit Your Battle Fuel"}
            </CardTitle>
            <CardDescription>
              Once both fighters submit, the OpenRouter AI writes side-by-side
              roasts and opens the {battle.votingDurationHours}h community vote.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {viewerParticipant.hasSubmitted ? (
              <StatusBanner
                variant="success"
                title="Submission Saved"
                description="Your submission is saved. Check back once your opponent submits — AI roasts trigger automatically when both are ready."
              />
            ) : (
              <form onSubmit={handleSubmitBio} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="battle-bio">
                    Optional Battle Intro / Ammo (up to 240 chars)
                  </Label>
                  <Textarea
                    id="battle-bio"
                    value={bioText}
                    onChange={(e) => setBioText(e.target.value)}
                    placeholder="I debug in production, drink three iced coffees before noon, and still lose trivia night..."
                    maxLength={240}
                    rows={3}
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-300">
                  <input
                    type="checkbox"
                    checked={useProfileInfo}
                    onChange={(e) => setUseProfileInfo(e.target.checked)}
                    className="size-4 rounded border-white/20 bg-zinc-900 accent-orange-500"
                  />
                  Include my profile bio &amp; handle as roast material
                </label>
                <Button
                  type="submit"
                  disabled={
                    submittingBio ||
                    (!useProfileInfo && bioText.trim().length < 5)
                  }
                  className="gap-2 bg-gradient-to-r from-orange-500 to-red-600 text-white"
                >
                  {submittingBio ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                  Submit to Battle Engine
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      ) : null}

      {canFinalizeNow ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-amber-200">
              Voting Window Complete
            </p>
            <p className="text-xs text-zinc-300">
              Finalize this battle now to award points, win streaks, and badges.
            </p>
          </div>
          <Button
            type="button"
            onClick={handleFinalize}
            disabled={finalizing}
            className="gap-2 bg-gradient-to-r from-orange-500 to-red-600 text-white"
          >
            {finalizing ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Trophy className="size-4" />
            )}
            Finalize &amp; Award Points
          </Button>
        </div>
      ) : null}

      {battle.status === "finalized" ? (
        <Card className="border-orange-500/35 bg-gradient-to-r from-orange-500/15 via-zinc-950 to-red-500/15">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-5">
            <div className="flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-full border border-orange-500/40 bg-orange-500/20">
                <Trophy className="size-5 text-orange-300" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-orange-300">
                  Final Verdict
                </p>
                <p className="text-lg font-bold text-white">
                  {battle.isDraw
                    ? "Tie Match — Declared a Draw (+20 pts each)"
                    : `${
                        battle.participants.find(
                          (p) => p.userId === battle.winnerUserId
                        )?.profile?.displayName ?? "Winner"
                      } Claims Victory!`}
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/leaderboard">View Leaderboard</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {battle.isViewerParticipant && battle.status === "voting_open" ? (
        <StatusBanner
          variant="info"
          title="Participant Lock Active"
          description="You are competing in this matchup — participants cannot vote in their own battle."
        />
      ) : !isAuthenticated && battle.status === "voting_open" ? (
        <StatusBanner
          variant="info"
          title="Sign In to Vote"
          description="Sign in to cast your single Fire, Mid, or Trash vote for the best roast."
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {fighterSlots.map((participant, index) => {
          const roleLabel =
            battle.mode === "group"
              ? `Contender #${index + 1}`
              : index === 0
                ? "Challenger"
                : "Opponent";
          if (!participant) {
            return (
              <Card
                key={roleLabel}
                className="flex flex-col justify-center border-dashed border-white/15 bg-zinc-950/60 p-6 text-center"
              >
                <p className="text-sm font-medium text-zinc-300">
                  Open {roleLabel} Slot
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Waiting for a challenger to accept this battle invitation.
                </p>
              </Card>
            );
          }

          const isWinner =
            battle.status === "finalized" &&
            !battle.isDraw &&
            battle.winnerUserId === participant.userId;
          const isVotedForThisFighter =
            battle.viewerVote?.votedParticipantUserId === participant.userId;

          return (
            <Card
              key={participant.userId}
              className={`flex flex-col border bg-zinc-950/90 ${
                isWinner
                  ? "border-orange-500/60 shadow-[0_0_24px_-8px_rgba(249,115,22,0.45)]"
                  : "border-white/10"
              }`}
            >
              <CardHeader className="space-y-3 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      src={participant.profile?.avatarUrl}
                      displayName={participant.profile?.displayName ?? roleLabel}
                      size="md"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={
                            participant.profile
                              ? `/u/${participant.profile.username}`
                              : "/battles"
                          }
                          className="font-semibold text-zinc-100 hover:text-orange-300"
                        >
                          {participant.profile?.displayName ?? roleLabel}
                        </Link>
                        {isWinner ? (
                          <Badge className="border-orange-500/50 bg-orange-500/20 text-orange-200">
                            Winner
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-zinc-400">
                        @{participant.profile?.username ?? "fighter"} ·{" "}
                        {participant.profile?.rankTier ?? "Rookie"}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="border-white/10 text-zinc-400">
                    {roleLabel}
                  </Badge>
                </div>

                {battle.status === "finalized" ? (
                  <div className="flex items-center justify-between rounded-md border border-white/10 bg-zinc-900/70 px-3 py-1.5 text-xs">
                    <span className="uppercase tracking-wide text-zinc-400">
                      Result: {participant.result}
                    </span>
                    <span className="font-mono font-semibold text-orange-300">
                      +{participant.pointsAwarded} pts awarded
                    </span>
                  </div>
                ) : null}
              </CardHeader>

              <CardContent className="flex-1 space-y-4">
                {participant.roastContent ? (
                  <div className="space-y-2 rounded-lg border border-white/10 bg-zinc-900/60 p-4">
                    <div className="flex items-center justify-between">
                      <Badge className="border-orange-500/30 bg-orange-500/15 text-orange-300">
                        {participant.roastAngle ?? "Main Roast"}
                      </Badge>
                      <Flame className="size-4 text-orange-400" />
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-100">
                      {participant.roastContent}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg border border-white/10 bg-zinc-900/40 p-4 text-xs text-zinc-400">
                    {battle.status === "awaiting_submissions"
                      ? participant.hasSubmitted
                        ? "Submission ready — awaiting opponent bio."
                        : "Waiting for fighter bio submission..."
                      : "AI roast will appear once both fighters accept and submit."}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Community Score</span>
                    <span className="font-mono font-semibold text-zinc-200">
                      {participant.battleVoteScore} pts
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {BATTLE_REACTION_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const count = participant.voteCounts[item.key];
                      const active =
                        isVotedForThisFighter &&
                        battle.viewerVote?.reaction === item.key;

                      return (
                        <button
                          key={item.key}
                          type="button"
                          disabled={
                            !canVote || votingParticipantId === participant.userId
                          }
                          onClick={() =>
                            handleCastBattleVote(participant.userId, item.key)
                          }
                          className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2 text-xs transition ${
                            active
                              ? item.activeClass
                              : canVote
                                ? `border-white/10 bg-zinc-900/80 text-zinc-300 ${item.idleClass}`
                                : "cursor-default border-white/10 bg-zinc-900/40 text-zinc-400"
                          }`}
                        >
                          <div className="flex items-center gap-1 font-medium">
                            <Icon className="size-3.5" />
                            <span>{item.label}</span>
                          </div>
                          <span className="mt-0.5 font-mono text-[11px] text-zinc-400">
                            {count} ({item.weightText})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="border-white/10 bg-zinc-950/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="size-4 text-orange-400" aria-hidden="true" />
            Ringside Battle Comments ({battle.commentCount})
          </CardTitle>
          <CardDescription>
            React to the matchup and drop commentary for both contenders.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {isAuthenticated ? (
            <form onSubmit={handlePostComment} className="space-y-2.5">
              <Textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Share your verdict or favorite burn from this matchup..."
              />
              <Button
                type="submit"
                size="sm"
                variant="flame"
                disabled={postingComment || commentText.trim().length < 2}
                className="gap-1.5"
              >
                {postingComment ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" aria-hidden="true" />
                )}
                Post Comment
              </Button>
            </form>
          ) : (
            <StatusBanner
              variant="info"
              title="Sign in to join the ringside chatter"
              description="Authenticated users can comment on active and finalized battles."
            />
          )}

          {comments.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No ringside comments yet"
              description="Be the first to weigh in on this 1v1 matchup."
            />
          ) : (
            <div className="space-y-2.5">
              {comments.map((comment) => (
                <div
                  key={comment.id}
                  className="rounded-lg border border-white/10 bg-zinc-900/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/u/${comment.author?.username ?? ""}`}
                      className="text-xs font-semibold text-orange-300 hover:underline"
                    >
                      @{comment.author?.username ?? "commenter"}
                    </Link>
                    <ReportDialogButton
                      targetType="comment"
                      targetId={comment.id}
                      isAuthenticated={isAuthenticated}
                    />
                  </div>
                  <p className="mt-1 text-sm text-zinc-200">{comment.content}</p>
                </div>
              ))}
            </div>
          )}

          {commentsHasMore ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingComments}
              onClick={() => void handleLoadMoreComments()}
            >
              {loadingComments ? (
                <Loader2 className="mr-2 size-3.5 animate-spin" />
              ) : null}
              Load More Comments
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
