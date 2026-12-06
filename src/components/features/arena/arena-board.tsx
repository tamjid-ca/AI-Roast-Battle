"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Clock,
  Copy,
  Flame,
  Loader2,
  MessageSquare,
  Plus,
  TrendingUp,
} from "lucide-react";
import { DailyRoastSpotlight } from "@/components/features/arena/daily-roast-spotlight";
import { RoastReactionBar } from "@/components/features/arena/roast-reaction-bar";
import { SaveRoastButton } from "@/components/features/roasts/save-roast-button";
import {
  BlockUserButton,
  ReportDialogButton,
} from "@/components/features/moderation/report-block-actions";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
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
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { ROAST_STYLES, type RoastStyle } from "@/lib/scoring";
import type {
  EnrichedArenaRequestDTO,
  EnrichedRoastDTO,
} from "@/services/arena.service";

interface ArenaBoardProps {
  currentUserId: string | null;
  dailyRoast?: EnrichedRoastDTO | null;
  initialRoasts: EnrichedRoastDTO[];
  initialRoastsCursor: string | null;
  initialRoastsHasMore: boolean;
  initialRequests: EnrichedArenaRequestDTO[];
  initialRequestsCursor: string | null;
  initialRequestsHasMore: boolean;
}

/** Interactive Public Roast Arena board with Recent/Top feed and Hot Seat requests. */
export function ArenaBoard({
  currentUserId,
  dailyRoast = null,
  initialRoasts,
  initialRoastsCursor,
  initialRoastsHasMore,
  initialRequests,
  initialRequestsCursor,
  initialRequestsHasMore,
}: ArenaBoardProps) {
  const { toast } = useToast();
  const isAuthenticated = Boolean(currentUserId);

  const [activeTab, setActiveTab] = React.useState<"feed" | "hotseat">("feed");
  const [sort, setSort] = React.useState<"recent" | "top">("recent");

  const [roasts, setRoasts] = React.useState<EnrichedRoastDTO[]>(initialRoasts);
  const [roastsCursor, setRoastsCursor] = React.useState<string | null>(
    initialRoastsCursor
  );
  const [roastsHasMore, setRoastsHasMore] = React.useState(
    initialRoastsHasMore
  );
  const [loadingFeed, setLoadingFeed] = React.useState(false);

  const [requests, setRequests] =
    React.useState<EnrichedArenaRequestDTO[]>(initialRequests);
  const [requestsCursor, setRequestsCursor] = React.useState<string | null>(
    initialRequestsCursor
  );
  const [requestsHasMore, setRequestsHasMore] = React.useState(
    initialRequestsHasMore
  );
  const [loadingRequests, setLoadingRequests] = React.useState(false);

  const [hotSeatOpen, setHotSeatOpen] = React.useState(false);
  const [promptText, setPromptText] = React.useState("");
  const [preferredStyle, setPreferredStyle] =
    React.useState<RoastStyle>("savage");
  const [creatingRequest, setCreatingRequest] = React.useState(false);

  const [targetRequest, setTargetRequest] =
    React.useState<EnrichedArenaRequestDTO | null>(null);
  const [roastContent, setRoastContent] = React.useState("");
  const [roastStyle, setRoastStyle] = React.useState<RoastStyle>("savage");
  const [submittingRoast, setSubmittingRoast] = React.useState(false);

  const fetchFeed = async (
    nextSort: "recent" | "top",
    cursor?: string | null
  ) => {
    setLoadingFeed(true);
    try {
      const params = new URLSearchParams({ sort: nextSort, limit: "12" });
      if (cursor) params.set("cursor", cursor);
      const res = await fetch(`/api/arena/feed?${params.toString()}`);
      const json = (await res.json()) as {
        data?: EnrichedRoastDTO[];
        meta?: { nextCursor?: string | null; hasMore?: boolean };
      };
      if (!res.ok || !json.data) {
        toast({ title: "Could not load arena feed", variant: "error" });
        return;
      }
      setRoasts((prev) => (cursor ? [...prev, ...json.data!] : json.data!));
      setRoastsCursor(json.meta?.nextCursor ?? null);
      setRoastsHasMore(Boolean(json.meta?.hasMore));
    } finally {
      setLoadingFeed(false);
    }
  };

  const fetchMoreRequests = async () => {
    if (!requestsCursor) return;
    setLoadingRequests(true);
    try {
      const params = new URLSearchParams({
        cursor: requestsCursor,
        limit: "12",
      });
      const res = await fetch(`/api/arena/requests?${params.toString()}`);
      const json = (await res.json()) as {
        data?: EnrichedArenaRequestDTO[];
        meta?: { nextCursor?: string | null; hasMore?: boolean };
      };
      if (!res.ok || !json.data) return;
      setRequests((prev) => [...prev, ...json.data!]);
      setRequestsCursor(json.meta?.nextCursor ?? null);
      setRequestsHasMore(Boolean(json.meta?.hasMore));
    } finally {
      setLoadingRequests(false);
    }
  };

  const handleSortChange = (nextSort: "recent" | "top") => {
    if (nextSort === sort) return;
    setSort(nextSort);
    void fetchFeed(nextSort, null);
  };

  const handleCreateHotSeat = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreatingRequest(true);
    try {
      const res = await fetch("/api/arena/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptText, preferredStyle }),
      });
      const json = (await res.json()) as {
        data?: EnrichedArenaRequestDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        toast({
          title: "Could not enter hot seat",
          description: json.error?.message,
          variant: "error",
        });
        return;
      }
      setRequests((prev) => [json.data!, ...prev]);
      setPromptText("");
      setHotSeatOpen(false);
      setActiveTab("hotseat");
      toast({
        title: "You are on the hot seat",
        description: "Other roasters can now take their shot.",
        variant: "success",
      });
    } finally {
      setCreatingRequest(false);
    }
  };

  const handleSubmitRoastToTarget = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    if (!targetRequest) return;
    setSubmittingRoast(true);
    try {
      const res = await fetch(
        `/api/arena/requests/${targetRequest.id}/roasts`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: roastContent, style: roastStyle }),
        }
      );
      const json = (await res.json()) as {
        data?: EnrichedRoastDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        toast({
          title: "Could not submit roast",
          description: json.error?.message,
          variant: "error",
        });
        return;
      }
      setRoasts((prev) => [json.data!, ...prev]);
      setRequests((prev) =>
        prev.map((item) =>
          item.id === targetRequest.id
            ? { ...item, roastCount: item.roastCount + 1 }
            : item
        )
      );
      setRoastContent("");
      setTargetRequest(null);
      toast({
        title: "Roast dropped into the Arena",
        variant: "success",
      });
    } finally {
      setSubmittingRoast(false);
    }
  };

  const handleBlockedUser = (blockedUserId: string) => {
    setRoasts((prev) =>
      prev.filter(
        (r) => r.authorId !== blockedUserId && r.subjectUserId !== blockedUserId
      )
    );
    setRequests((prev) => prev.filter((req) => req.userId !== blockedUserId));
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copied roast", variant: "success" });
    } catch {
      toast({ title: "Clipboard blocked", variant: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <DailyRoastSpotlight roast={dailyRoast} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "feed" | "hotseat")}
          className="w-full"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList className="bg-secondary">
              <TabsTrigger value="feed">Public Roasts</TabsTrigger>
              <TabsTrigger value="hotseat">
                Hot Seat ({requests.length})
              </TabsTrigger>
            </TabsList>

            <div className="flex flex-wrap items-center gap-2">
              {activeTab === "feed" && (
                <div className="inline-flex rounded-lg border border-border bg-secondary/50 p-0.5">
                  <button
                    type="button"
                    onClick={() => handleSortChange("recent")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      sort === "recent"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Clock className="size-3" aria-hidden="true" />
                    Recent
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSortChange("top")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      sort === "top"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <TrendingUp className="size-3" aria-hidden="true" />
                    Top
                  </button>
                </div>
              )}

              {isAuthenticated ? (
                <Dialog open={hotSeatOpen} onOpenChange={setHotSeatOpen}>
                  <DialogTrigger asChild>
                    <Button variant="flame" size="sm">
                      <Plus className="size-3.5" aria-hidden="true" />
                      Enter Hot Seat
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Step Onto the Hot Seat</DialogTitle>
                      <DialogDescription>
                        Drop your bio, habit, or flex so the arena can roast
                        you.
                      </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateHotSeat} className="space-y-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="hotseat-prompt">Your Prompt</Label>
                          <span className="font-mono text-xs text-muted-foreground">
                            {promptText.length}/300
                          </span>
                        </div>
                        <Textarea
                          id="hotseat-prompt"
                          required
                          minLength={10}
                          maxLength={300}
                          rows={4}
                          value={promptText}
                          onChange={(e) => setPromptText(e.target.value)}
                          placeholder="I drink three cold brews before noon and still reply 'per my last email'..."
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label>Preferred Style</Label>
                        <div className="grid grid-cols-2 gap-2">
                          {ROAST_STYLES.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setPreferredStyle(st)}
                              aria-pressed={preferredStyle === st}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize ${
                                preferredStyle === st
                                  ? "border-orange-500/50 bg-orange-500/15 text-orange-300"
                                  : "border-border bg-secondary/45 text-muted-foreground"
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>

                      <DialogFooter>
                        <Button
                          type="submit"
                          variant="flame"
                          size="sm"
                          disabled={creatingRequest}
                        >
                          {creatingRequest && (
                            <Loader2
                              className="size-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          )}
                          Submit to Arena
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              ) : (
                <Button asChild variant="flame" size="sm">
                  <Link href="/sign-in?callbackUrl=/arena">
                    Sign In to Participate
                  </Link>
                </Button>
              )}
            </div>
          </div>

          <TabsContent value="feed" className="pt-5">
            {loadingFeed && roasts.length === 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                <RoastCardSkeleton />
                <RoastCardSkeleton />
              </div>
            ) : roasts.length === 0 ? (
              <EmptyState
                icon={Flame}
                title="Arena feed is waiting for heat"
                description="Publish a roast from the AI Generator or step onto the Hot Seat to kick off the public feed."
                action={
                  <Button asChild variant="flame" size="sm">
                    <Link href="/generate">Open AI Generator</Link>
                  </Button>
                }
              />
            ) : (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  {roasts.map((roast) => {
                    const isOwner = currentUserId === roast.authorId;
                    return (
                      <Card
                        key={roast.id}
                        className="flex flex-col justify-between bg-card/95"
                      >
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <UserAvatar
                                src={roast.author?.avatarUrl}
                                displayName={
                                  roast.author?.displayName ?? "Roaster"
                                }
                                size="sm"
                              />
                              <div className="min-w-0">
                                <Link
                                  href={`/u/${roast.author?.username ?? ""}`}
                                  className="block truncate text-sm font-semibold text-foreground hover:text-orange-300"
                                >
                                  @{roast.author?.username ?? "roaster"}
                                </Link>
                                <p className="text-[11px] text-muted-foreground">
                                  {roast.subject &&
                                  roast.subjectUserId !== roast.authorId
                                    ? `Roasting @${roast.subject.username}`
                                    : roast.isAiGenerated
                                      ? "AI Roast Solo"
                                      : "Community Roast"}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Badge variant="ember">{roast.angle}</Badge>
                              <Badge variant="outline" className="capitalize">
                                {roast.style}
                              </Badge>
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent className="space-y-3 py-2">
                          {roast.mediaAsset?.secureUrl && (
                            <Link
                              href={`/roasts/${roast.id}`}
                              className="relative block h-44 w-full overflow-hidden rounded-lg border border-white/10 bg-zinc-900"
                            >
                              <Image
                                src={roast.mediaAsset.secureUrl}
                                alt="Selfie roast image"
                                fill
                                sizes="(max-width: 768px) 100vw, 50vw"
                                className="object-cover transition-transform duration-300 hover:scale-[1.02]"
                              />
                            </Link>
                          )}
                          <Link
                            href={`/roasts/${roast.id}`}
                            className="block text-sm leading-relaxed text-zinc-100 hover:text-orange-200"
                          >
                            &ldquo;{roast.content}&rdquo;
                          </Link>
                        </CardContent>

                        <CardFooter className="flex-wrap justify-between gap-2 bg-secondary/25">
                          <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                            <RoastReactionBar
                              roastId={roast.id}
                              initialCounts={roast.voteCounts}
                              initialViewerReaction={roast.viewerReaction}
                              isOwner={isOwner}
                              isAuthenticated={isAuthenticated}
                              onVoted={(next) =>
                                setRoasts((prev) =>
                                  prev.map((item) =>
                                    item.id === roast.id
                                      ? {
                                          ...item,
                                          voteCounts: next.voteCounts,
                                          score: next.score,
                                          viewerReaction: next.reaction,
                                        }
                                      : item
                                  )
                                )
                              }
                            />
                            <SaveRoastButton
                              roastId={roast.id}
                              initialSaved={roast.viewerSaved}
                              initialSaveCount={roast.saveCount}
                              isAuthenticated={isAuthenticated}
                              onChanged={(next) =>
                                setRoasts((prev) =>
                                  prev.map((item) =>
                                    item.id === roast.id
                                      ? {
                                          ...item,
                                          viewerSaved: next.saved,
                                          saveCount: next.saveCount,
                                        }
                                      : item
                                  )
                                )
                              }
                            />
                            <Link
                              href={`/roasts/${roast.id}`}
                              className="inline-flex items-center gap-1 pl-1 text-zinc-300 hover:text-orange-300"
                            >
                              <MessageSquare
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              {roast.commentCount}
                            </Link>
                          </div>

                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              onClick={() => void handleCopy(roast.content)}
                            >
                              <Copy className="size-3" aria-hidden="true" />
                            </Button>
                            {!isOwner && (
                              <>
                                <ReportDialogButton
                                  targetType="roast"
                                  targetId={roast.id}
                                  isAuthenticated={isAuthenticated}
                                />
                                <BlockUserButton
                                  targetUserId={roast.authorId}
                                  targetUsername={roast.author?.username}
                                  isAuthenticated={isAuthenticated}
                                  onBlocked={handleBlockedUser}
                                />
                              </>
                            )}
                          </div>
                        </CardFooter>
                      </Card>
                    );
                  })}
                </div>

                {roastsHasMore && (
                  <div className="flex justify-center pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loadingFeed}
                      onClick={() => void fetchFeed(sort, roastsCursor)}
                    >
                      {loadingFeed && (
                        <Loader2
                          className="size-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      )}
                      Load More Roasts
                    </Button>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="hotseat" className="pt-5">
            {requests.length === 0 ? (
              <EmptyState
                icon={Flame}
                title="No open hot-seat prompts yet"
                description="Step onto the hot seat to invite the community to roast your bio or habits."
              />
            ) : (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  {requests.map((req) => {
                    const isSelf = currentUserId === req.userId;
                    return (
                      <Card key={req.id} className="bg-card">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <UserAvatar
                                src={req.author?.avatarUrl}
                                displayName={
                                  req.author?.displayName ?? "Challenger"
                                }
                                size="sm"
                              />
                              <div>
                                <Link
                                  href={`/u/${req.author?.username ?? ""}`}
                                  className="text-sm font-semibold text-foreground hover:text-orange-300"
                                >
                                  @{req.author?.username ?? "challenger"}
                                </Link>
                                <CardDescription className="text-[11px]">
                                  {req.roastCount} roasts received
                                </CardDescription>
                              </div>
                            </div>
                            <Badge variant="ember" className="capitalize">
                              Wants {req.preferredStyle}
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm leading-relaxed text-zinc-200">
                            &ldquo;{req.promptText}&rdquo;
                          </p>
                        </CardContent>
                        <CardFooter className="justify-between bg-secondary/25">
                          <div className="flex items-center gap-1">
                            {!isSelf && (
                              <>
                                <ReportDialogButton
                                  targetType="arena_request"
                                  targetId={req.id}
                                  isAuthenticated={isAuthenticated}
                                />
                                <BlockUserButton
                                  targetUserId={req.userId}
                                  targetUsername={req.author?.username}
                                  isAuthenticated={isAuthenticated}
                                  onBlocked={handleBlockedUser}
                                />
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <Button asChild variant="outline" size="xs">
                              <Link href={`/arena/requests/${req.id}`}>
                                View ({req.roastCount})
                              </Link>
                            </Button>
                            {isAuthenticated && !isSelf && (
                              <Button
                                type="button"
                                variant="flame"
                                size="xs"
                                onClick={() => {
                                  setTargetRequest(req);
                                  setRoastStyle(req.preferredStyle);
                                }}
                              >
                                Roast Them
                              </Button>
                            )}
                          </div>
                        </CardFooter>
                      </Card>
                    );
                  })}
                </div>

                {requestsHasMore && (
                  <div className="flex justify-center pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loadingRequests}
                      onClick={() => void fetchMoreRequests()}
                    >
                      Load More Requests
                    </Button>
                  </div>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Submit roast against hot seat dialog */}
      <Dialog
        open={Boolean(targetRequest)}
        onOpenChange={(open) => {
          if (!open) setTargetRequest(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Roast @{targetRequest?.author?.username ?? "challenger"}
            </DialogTitle>
            <DialogDescription>
              &ldquo;{targetRequest?.promptText}&rdquo;
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitRoastToTarget} className="space-y-4">
            {!isAuthenticated && (
              <StatusBanner variant="info" title="Sign in required" />
            )}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="arena-roast-input">Your Roast</Label>
                <span className="font-mono text-xs text-muted-foreground">
                  {roastContent.length}/400
                </span>
              </div>
              <Textarea
                id="arena-roast-input"
                required
                minLength={10}
                maxLength={400}
                rows={4}
                value={roastContent}
                onChange={(e) => setRoastContent(e.target.value)}
                placeholder="Keep it punchy, original, and playful..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Style</Label>
              <div className="grid grid-cols-2 gap-2">
                {ROAST_STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRoastStyle(st)}
                    aria-pressed={roastStyle === st}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize ${
                      roastStyle === st
                        ? "border-orange-500/50 bg-orange-500/15 text-orange-300"
                        : "border-border bg-secondary/45 text-muted-foreground"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="submit"
                variant="flame"
                size="sm"
                disabled={submittingRoast}
              >
                {submittingRoast && (
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                Drop Roast
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
