"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  Globe,
  Loader2,
  Lock,
  MessageSquare,
  Trash2,
} from "lucide-react";
import { RoastReactionBar } from "@/components/features/arena/roast-reaction-bar";
import { SaveRoastButton } from "@/components/features/roasts/save-roast-button";
import { ShareableCardDialog } from "@/components/features/social/shareable-card-dialog";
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
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import type { EnrichedRoastDTO } from "@/services/arena.service";
import type { EnrichedCommentDTO } from "@/services/comment.service";

interface RoastDetailViewProps {
  currentUserId: string | null;
  initialRoast: EnrichedRoastDTO;
  initialComments: EnrichedCommentDTO[];
  initialCommentsCursor: string | null;
  initialCommentsHasMore: boolean;
}

/** Roast detail card with privacy controls, moderation actions, and paginated comments. */
export function RoastDetailView({
  currentUserId,
  initialRoast,
  initialComments,
  initialCommentsCursor,
  initialCommentsHasMore,
}: RoastDetailViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isAuthenticated = Boolean(currentUserId);
  const isOwner = Boolean(currentUserId && currentUserId === initialRoast.authorId);

  const [roast, setRoast] = React.useState(initialRoast);
  const [comments, setComments] = React.useState(initialComments);
  const [commentsCursor, setCommentsCursor] = React.useState(
    initialCommentsCursor
  );
  const [commentsHasMore, setCommentsHasMore] = React.useState(
    initialCommentsHasMore
  );
  const [commentText, setCommentText] = React.useState("");
  const [postingComment, setPostingComment] = React.useState(false);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [busyOwnerAction, setBusyOwnerAction] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(roast.content);
      toast({ title: "Copied roast", variant: "success" });
    } catch {
      toast({ title: "Clipboard blocked", variant: "error" });
    }
  };

  const handleToggleVisibility = async () => {
    const next = roast.visibility === "public" ? "private" : "public";
    setBusyOwnerAction(true);
    try {
      const res = await fetch(`/api/roasts/${roast.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: next }),
      });
      if (!res.ok) {
        toast({ title: "Could not update visibility", variant: "error" });
        return;
      }
      setRoast((prev) => ({ ...prev, visibility: next }));
      toast({ title: `Visibility set to ${next}`, variant: "success" });
    } finally {
      setBusyOwnerAction(false);
    }
  };

  const handleDelete = async () => {
    setBusyOwnerAction(true);
    try {
      const res = await fetch(`/api/roasts/${roast.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast({ title: "Delete failed", variant: "error" });
        return;
      }
      toast({ title: "Roast deleted", variant: "success" });
      router.push("/arena");
      router.refresh();
    } finally {
      setBusyOwnerAction(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/roasts/${roast.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentText }),
      });
      const json = (await res.json()) as {
        data?: EnrichedCommentDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        toast({
          title: "Comment failed",
          description: json.error?.message,
          variant: "error",
        });
        return;
      }
      setComments((prev) => [json.data!, ...prev]);
      setRoast((prev) => ({ ...prev, commentCount: prev.commentCount + 1 }));
      setCommentText("");
    } finally {
      setPostingComment(false);
    }
  };

  const handleLoadMoreComments = async () => {
    if (!commentsCursor) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({
        cursor: commentsCursor,
        limit: "15",
      });
      const res = await fetch(
        `/api/roasts/${roast.id}/comments?${params.toString()}`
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
      setLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="bg-card">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <UserAvatar
                src={roast.author?.avatarUrl}
                displayName={roast.author?.displayName ?? "Roaster"}
                size="md"
              />
              <div>
                <Link
                  href={`/u/${roast.author?.username ?? ""}`}
                  className="font-heading text-base font-semibold text-foreground hover:text-orange-300"
                >
                  @{roast.author?.username ?? "roaster"}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {roast.subject && roast.subjectUserId !== roast.authorId
                    ? `Target: @${roast.subject.username}`
                    : roast.isAiGenerated
                      ? "AI Roast Solo"
                      : "Arena Submission"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="ember">{roast.angle}</Badge>
              <Badge variant="outline" className="capitalize">
                {roast.style} · {roast.intensity}
              </Badge>
              <Badge
                variant={roast.visibility === "public" ? "amber" : "secondary"}
              >
                {roast.visibility === "public" ? (
                  <Globe className="size-3" aria-hidden="true" />
                ) : (
                  <Lock className="size-3" aria-hidden="true" />
                )}
                {roast.visibility}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 py-6">
          {roast.mediaAsset?.secureUrl && (
            <div className="relative aspect-square max-w-sm overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
              <Image
                src={roast.mediaAsset.secureUrl}
                alt="Roast subject uploaded image"
                fill
                sizes="(max-width: 640px) 100vw, 384px"
                className="object-cover"
              />
            </div>
          )}
          <p className="font-heading text-xl leading-relaxed font-medium text-foreground">
            &ldquo;{roast.content}&rdquo;
          </p>
        </CardContent>

        <CardFooter className="flex-wrap justify-between gap-3 bg-secondary/25">
          <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground">
            <RoastReactionBar
              roastId={roast.id}
              initialCounts={roast.voteCounts}
              initialViewerReaction={roast.viewerReaction}
              isOwner={isOwner}
              isAuthenticated={isAuthenticated}
              onVoted={(next) =>
                setRoast((prev) => ({
                  ...prev,
                  voteCounts: next.voteCounts,
                  score: next.score,
                  viewerReaction: next.reaction,
                }))
              }
            />
            <SaveRoastButton
              roastId={roast.id}
              initialSaved={roast.viewerSaved}
              initialSaveCount={roast.saveCount}
              isAuthenticated={isAuthenticated}
              onChanged={(next) =>
                setRoast((prev) => ({
                  ...prev,
                  viewerSaved: next.saved,
                  saveCount: next.saveCount,
                }))
              }
            />
            <span className="inline-flex items-center gap-1 text-zinc-300">
              <MessageSquare className="size-3.5" aria-hidden="true" />
              {roast.commentCount} comments
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void handleCopy()}
            >
              <Copy className="size-3" aria-hidden="true" />
              Copy
            </Button>

            <ShareableCardDialog
              payload={{
                kind: "roast",
                title: roast.angle,
                content: roast.content,
                angle: roast.angle,
                style: roast.style,
                intensity: roast.intensity,
                authorHandle: roast.author?.username ?? "roaster",
                subjectHandle: roast.subject?.username ?? null,
                score: roast.score,
                fireCount: roast.voteCounts.fire,
                sharePath: `/roasts/${roast.id}`,
              }}
            />

            {isOwner ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={busyOwnerAction}
                  onClick={() => void handleToggleVisibility()}
                >
                  {roast.visibility === "public"
                    ? "Make Private"
                    : "Make Public"}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="xs"
                  disabled={busyOwnerAction}
                  onClick={() => void handleDelete()}
                >
                  <Trash2 className="size-3" aria-hidden="true" />
                  Delete
                </Button>
              </>
            ) : (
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
                  onBlocked={() => router.push("/arena")}
                />
              </>
            )}
          </div>
        </CardFooter>
      </Card>

      {/* Comments Section */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          Comments ({roast.commentCount})
        </h2>

        {isAuthenticated ? (
          <form onSubmit={handlePostComment} className="space-y-3">
            <Textarea
              required
              minLength={1}
              maxLength={500}
              rows={3}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="React or drop a follow-up jab..."
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-muted-foreground">
                {commentText.length}/500
              </span>
              <Button
                type="submit"
                variant="flame"
                size="sm"
                disabled={postingComment || !commentText.trim()}
              >
                {postingComment && (
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                Post Comment
              </Button>
            </div>
          </form>
        ) : (
          <Card className="bg-card/70">
            <CardContent className="flex items-center justify-between py-4 text-sm">
              <span className="text-muted-foreground">
                Sign in to comment on roasts.
              </span>
              <Button asChild variant="flame" size="sm">
                <Link href={`/sign-in?callbackUrl=/roasts/${roast.id}`}>
                  Sign In
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {comments.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No comments yet"
            description="Be the first to weigh in on this burn."
          />
        ) : (
          <div className="space-y-3">
            {comments.map((comment) => {
              const isCommentOwner = currentUserId === comment.authorId;
              return (
                <Card key={comment.id} className="bg-card/85">
                  <CardContent className="space-y-2 pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <UserAvatar
                          src={comment.author?.avatarUrl}
                          displayName={
                            comment.author?.displayName ?? "Commenter"
                          }
                          size="sm"
                        />
                        <Link
                          href={`/u/${comment.author?.username ?? ""}`}
                          className="text-sm font-semibold text-foreground hover:text-orange-300"
                        >
                          @{comment.author?.username ?? "user"}
                        </Link>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-muted-foreground">
                          {new Intl.DateTimeFormat("en-US", {
                            month: "short",
                            day: "numeric",
                          }).format(new Date(comment.createdAt))}
                        </span>
                        {!isCommentOwner && (
                          <ReportDialogButton
                            targetType="comment"
                            targetId={comment.id}
                            isAuthenticated={isAuthenticated}
                            label=""
                          />
                        )}
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-200">
                      {comment.content}
                    </p>
                  </CardContent>
                </Card>
              );
            })}

            {commentsHasMore && (
              <div className="flex justify-center pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMoreComments()}
                >
                  {loadingMore && (
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  Load More Comments
                </Button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
