import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Lock } from "lucide-react";
import { RoastDetailView } from "@/components/features/arena/roast-detail-view";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState, RoastCardSkeleton } from "@/components/ui/feedback";
import { AppError } from "@/lib/api-response";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getEnrichedRoastDetail } from "@/services/arena.service";
import { listCommentsForRoast } from "@/services/comment.service";

export const metadata: Metadata = { title: "Roast Details" };

async function RoastDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const viewer = await getOptionalActiveSession();

  let roast;
  try {
    roast = await getEnrichedRoastDetail(id, viewer?.userId);
  } catch (error) {
    if (error instanceof AppError && error.code === "FORBIDDEN") {
      return (
        <EmptyState
          icon={Lock}
          title="Private Roast"
          description="Only the author of this roast can view it while visibility is set to private."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/arena">Return to Arena</Link>
            </Button>
          }
        />
      );
    }
    if (error instanceof AppError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const commentsPage = await listCommentsForRoast({
    roastId: id,
    limit: 15,
    viewerUserId: viewer?.userId,
  });

  return (
    <RoastDetailView
      currentUserId={viewer?.userId ?? null}
      initialRoast={roast}
      initialComments={commentsPage.items}
      initialCommentsCursor={commentsPage.nextCursor}
      initialCommentsHasMore={commentsPage.hasMore}
    />
  );
}

export default function RoastDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Roast Details"
        description="Inspect the roast, discuss in comments, or flag safety violations."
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
        <RoastDetailContent params={params} />
      </Suspense>
    </div>
  );
}
