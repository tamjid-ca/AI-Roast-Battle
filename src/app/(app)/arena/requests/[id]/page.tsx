import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { HotSeatRevengePanel } from "@/components/features/arena/hot-seat-revenge-panel";
import { RoastReactionBar } from "@/components/features/arena/roast-reaction-bar";
import { SaveRoastButton } from "@/components/features/roasts/save-roast-button";
import { PageHeader } from "@/components/layout/page-header";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { EmptyState, RoastCardSkeleton } from "@/components/ui/feedback";
import { AppError } from "@/lib/api-response";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getArenaRequestDetail } from "@/services/arena.service";

export const metadata: Metadata = { title: "Hot Seat Submissions" };

async function HotSeatDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const viewer = await getOptionalActiveSession();

  let detail;
  try {
    detail = await getArenaRequestDetail(id, viewer?.userId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  return (
    <div className="space-y-6">
      <Card className="border-orange-500/30 bg-card">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <UserAvatar
                src={detail.request.author?.avatarUrl}
                displayName={
                  detail.request.author?.displayName ?? "Challenger"
                }
                size="sm"
              />
              <Link
                href={`/u/${detail.request.author?.username ?? ""}`}
                className="font-heading text-base font-semibold text-foreground hover:text-orange-300"
              >
                @{detail.request.author?.username ?? "challenger"}
              </Link>
            </div>
            <Badge variant="ember" className="capitalize">
              Style: {detail.request.preferredStyle}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-base leading-relaxed text-zinc-100">
            &ldquo;{detail.request.promptText}&rdquo;
          </p>
        </CardContent>
      </Card>

      <HotSeatRevengePanel
        request={detail.request}
        roasts={detail.roasts}
        initialRevengeRoast={detail.revengeRoast}
        isOwner={Boolean(viewer?.userId && viewer.userId === detail.request.userId)}
      />

      {detail.roasts.length === 0 ? (
        <EmptyState
          title="No roasts submitted yet"
          description="Return to the Arena Hot Seat tab to drop the opening shot."
          action={
            <Button asChild variant="flame" size="sm">
              <Link href="/arena">Back to Arena</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {detail.roasts.map((roast) => (
            <Card key={roast.id} className="bg-card/90">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/u/${roast.author?.username ?? ""}`}
                    className="text-sm font-semibold text-foreground hover:text-orange-300"
                  >
                    @{roast.author?.username ?? "roaster"}
                  </Link>
                  <Badge variant="outline" className="capitalize">
                    {roast.style}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-zinc-200">
                  &ldquo;{roast.content}&rdquo;
                </p>
              </CardContent>
              <CardFooter className="flex-wrap justify-between gap-2 bg-secondary/25">
                <div className="flex items-center gap-2">
                  <RoastReactionBar
                    roastId={roast.id}
                    initialCounts={roast.voteCounts}
                    initialViewerReaction={roast.viewerReaction}
                    isOwner={Boolean(viewer?.userId && viewer.userId === roast.authorId)}
                    isAuthenticated={Boolean(viewer)}
                  />
                  <SaveRoastButton
                    roastId={roast.id}
                    initialSaved={roast.viewerSaved}
                    initialSaveCount={roast.saveCount}
                    isAuthenticated={Boolean(viewer)}
                  />
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                    <MessageSquare className="size-3.5" aria-hidden="true" />
                    {roast.commentCount}
                  </span>
                </div>
                <Button asChild variant="outline" size="xs">
                  <Link href={`/roasts/${roast.id}`}>Open Details</Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function HotSeatRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Hot Seat Submissions"
        description="Community roasts targeting this arena prompt."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/arena">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to Arena
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<RoastCardSkeleton />}>
        <HotSeatDetailContent params={params} />
      </Suspense>
    </div>
  );
}
