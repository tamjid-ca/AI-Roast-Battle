"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Bookmark, Loader2, MessageSquare } from "lucide-react";
import { RoastReactionBar } from "@/components/features/arena/roast-reaction-bar";
import { SaveRoastButton } from "@/components/features/roasts/save-roast-button";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import type { EnrichedRoastDTO } from "@/services/arena.service";

interface SavedRoastsBoardProps {
  currentUserId: string;
  initialItems: EnrichedRoastDTO[];
  initialCursor: string | null;
  initialHasMore: boolean;
}

export function SavedRoastsBoard({
  currentUserId,
  initialItems,
  initialCursor,
  initialHasMore,
}: SavedRoastsBoardProps) {
  const [items, setItems] = React.useState(initialItems);
  const [cursor, setCursor] = React.useState(initialCursor);
  const [hasMore, setHasMore] = React.useState(initialHasMore);
  const [loadingMore, setLoadingMore] = React.useState(false);

  const handleLoadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/roasts/saved?cursor=${encodeURIComponent(cursor)}&limit=15`
      );
      const json = (await res.json()) as {
        data?: EnrichedRoastDTO[];
        meta?: { nextCursor?: string | null; hasMore?: boolean };
      };
      if (!res.ok || !json.data) return;
      setItems((prev) => [...prev, ...json.data!]);
      setCursor(json.meta?.nextCursor ?? null);
      setHasMore(Boolean(json.meta?.hasMore));
    } finally {
      setLoadingMore(false);
    }
  };

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="No bookmarked roasts yet"
        description="Bookmark your favorite burns from the Public Arena or Roast Detail view to collect them here."
        action={
          <Button asChild variant="flame" size="sm">
            <Link href="/arena">Explore Arena</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((roast) => (
          <Card key={roast.id} className="flex flex-col bg-card/90">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <UserAvatar
                    src={roast.author?.avatarUrl}
                    displayName={roast.author?.displayName ?? "Roaster"}
                    size="sm"
                  />
                  <div>
                    <Link
                      href={`/u/${roast.author?.username ?? ""}`}
                      className="text-sm font-semibold text-foreground hover:text-orange-300"
                    >
                      @{roast.author?.username ?? "roaster"}
                    </Link>
                    <p className="text-[11px] text-muted-foreground">
                      {roast.subject && roast.subjectUserId !== roast.authorId
                        ? `Roasting @${roast.subject.username}`
                        : roast.roastType}
                    </p>
                  </div>
                </div>
                <Badge variant="ember">{roast.angle}</Badge>
              </div>
            </CardHeader>

            <CardContent className="flex-1 space-y-3 py-2">
              {roast.mediaAsset?.secureUrl && (
                <div className="relative h-40 w-full overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                  <Image
                    src={roast.mediaAsset.secureUrl}
                    alt="Bookmarked selfie roast"
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
              )}
              <Link
                href={`/roasts/${roast.id}`}
                className="block text-sm leading-relaxed text-zinc-100 hover:text-orange-200"
              >
                &ldquo;{roast.content}&rdquo;
              </Link>
            </CardContent>

            <CardFooter className="flex-wrap justify-between gap-2 bg-secondary/25">
              <div className="flex items-center gap-2">
                <RoastReactionBar
                  roastId={roast.id}
                  initialCounts={roast.voteCounts}
                  initialViewerReaction={roast.viewerReaction}
                  isOwner={roast.authorId === currentUserId}
                  isAuthenticated
                />
                <SaveRoastButton
                  roastId={roast.id}
                  initialSaved={roast.viewerSaved}
                  initialSaveCount={roast.saveCount}
                  isAuthenticated
                  onChanged={(next) => {
                    if (!next.saved) {
                      setItems((prev) => prev.filter((item) => item.id !== roast.id));
                    }
                  }}
                />
                <Link
                  href={`/roasts/${roast.id}`}
                  className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-zinc-200"
                >
                  <MessageSquare className="size-3.5" aria-hidden="true" />
                  {roast.commentCount}
                </Link>
              </div>
            </CardFooter>
          </Card>
        ))}
      </div>

      {hasMore && (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleLoadMore()}
            disabled={loadingMore}
          >
            {loadingMore ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : null}
            Load More Saved
          </Button>
        </div>
      )}
    </div>
  );
}
