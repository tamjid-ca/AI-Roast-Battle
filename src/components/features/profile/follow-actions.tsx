"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UserCheck, UserPlus, Users } from "lucide-react";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import type { FollowListUserDTO } from "@/services/follow.service";

interface FollowActionsProps {
  targetUserId: string;
  targetUsername: string;
  isOwner: boolean;
  isViewerAuthenticated: boolean;
  initialFollowerCount: number;
  initialFollowingCount: number;
  initialIsFollowing: boolean;
}

/** Interactive follow/unfollow control plus paginated followers/following dialogs. */
export function FollowActions({
  targetUserId,
  targetUsername,
  isOwner,
  isViewerAuthenticated,
  initialFollowerCount,
  initialFollowingCount,
  initialIsFollowing,
}: FollowActionsProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [isFollowing, setIsFollowing] = React.useState(initialIsFollowing);
  const [followerCount, setFollowerCount] =
    React.useState(initialFollowerCount);
  const [followingCount, setFollowingCount] = React.useState(
    initialFollowingCount
  );
  const [toggling, setToggling] = React.useState(false);

  const [modalDirection, setModalDirection] = React.useState<
    "followers" | "following" | null
  >(null);
  const [listItems, setListItems] = React.useState<FollowListUserDTO[]>([]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [hasMore, setHasMore] = React.useState(false);
  const [loadingList, setLoadingList] = React.useState(false);

  const handleToggleFollow = async () => {
    if (!isViewerAuthenticated) {
      toast({
        title: "Sign in required",
        description: "Sign in to follow roasters.",
        variant: "error",
      });
      return;
    }
    if (toggling) return;

    setToggling(true);
    try {
      const res = await fetch(`/api/users/${targetUserId}/follow`, {
        method: isFollowing ? "DELETE" : "POST",
      });
      const json = (await res.json()) as {
        data?: {
          isFollowing: boolean;
          followerCount: number;
          followingCount: number;
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        toast({
          title: "Follow update failed",
          description: json.error?.message ?? "Please retry",
          variant: "error",
        });
        return;
      }

      setIsFollowing(json.data.isFollowing);
      setFollowerCount(json.data.followerCount);
      setFollowingCount(json.data.followingCount);
      toast({
        title: json.data.isFollowing
          ? `Following @${targetUsername}`
          : `Unfollowed @${targetUsername}`,
        variant: "success",
      });
      router.refresh();
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setToggling(false);
    }
  };

  const loadConnections = async (
    direction: "followers" | "following",
    nextCursor?: string
  ) => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams({ limit: "20" });
      if (nextCursor) params.set("cursor", nextCursor);
      const res = await fetch(
        `/api/users/${targetUserId}/${direction}?${params.toString()}`
      );
      const json = (await res.json()) as {
        data?: FollowListUserDTO[];
        meta?: { nextCursor?: string | null; hasMore?: boolean };
      };
      if (!res.ok || !json.data) return;

      setListItems((prev) =>
        nextCursor ? [...prev, ...json.data!] : json.data!
      );
      setCursor(json.meta?.nextCursor ?? null);
      setHasMore(Boolean(json.meta?.hasMore));
    } finally {
      setLoadingList(false);
    }
  };

  const openModal = (direction: "followers" | "following") => {
    setModalDirection(direction);
    setListItems([]);
    setCursor(null);
    setHasMore(false);
    void loadConnections(direction);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => openModal("followers")}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900/70 px-2.5 py-1 text-xs text-zinc-200 transition hover:border-orange-500/40"
      >
        <span className="font-mono font-semibold text-white">
          {followerCount}
        </span>
        <span className="text-zinc-400">Followers</span>
      </button>

      <button
        type="button"
        onClick={() => openModal("following")}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900/70 px-2.5 py-1 text-xs text-zinc-200 transition hover:border-orange-500/40"
      >
        <span className="font-mono font-semibold text-white">
          {followingCount}
        </span>
        <span className="text-zinc-400">Following</span>
      </button>

      {!isOwner && (
        <Button
          type="button"
          size="sm"
          variant={isFollowing ? "secondary" : "flame"}
          disabled={toggling}
          onClick={() => void handleToggleFollow()}
          className="gap-1.5"
        >
          {toggling ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : isFollowing ? (
            <UserCheck className="size-3.5 text-emerald-400" aria-hidden="true" />
          ) : (
            <UserPlus className="size-3.5" aria-hidden="true" />
          )}
          {isFollowing ? "Following" : "Follow"}
        </Button>
      )}

      <Dialog
        open={modalDirection !== null}
        onOpenChange={(open) => {
          if (!open) setModalDirection(null);
        }}
      >
        <DialogContent className="border-white/10 bg-zinc-950 text-zinc-100 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="capitalize">
              @{targetUsername}&apos;s {modalDirection}
            </DialogTitle>
            <DialogDescription>
              {modalDirection === "followers"
                ? "Community members following this roaster."
                : "Accounts followed by this roaster."}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {loadingList && listItems.length === 0 ? (
              <div className="flex items-center justify-center py-8 text-sm text-zinc-400">
                <Loader2 className="mr-2 size-4 animate-spin" />
                Loading list...
              </div>
            ) : listItems.length === 0 ? (
              <EmptyState
                icon={Users}
                title={`No ${modalDirection ?? "users"} yet`}
                description="Follow counts update as community members connect."
              />
            ) : (
              listItems.map((entry) => (
                <Link
                  key={entry.userId}
                  href={`/u/${entry.username}`}
                  onClick={() => setModalDirection(null)}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-zinc-900/70 p-2.5 transition hover:border-orange-500/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <UserAvatar
                      src={entry.avatarUrl}
                      displayName={entry.displayName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {entry.displayName}
                      </p>
                      <p className="truncate font-mono text-xs text-zinc-400">
                        @{entry.username}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    {entry.rankTier}
                  </Badge>
                </Link>
              ))
            )}
          </div>

          {hasMore && modalDirection ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingList}
              onClick={() =>
                void loadConnections(modalDirection, cursor ?? undefined)
              }
            >
              {loadingList ? (
                <Loader2 className="mr-2 size-3.5 animate-spin" />
              ) : null}
              Load More
            </Button>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
