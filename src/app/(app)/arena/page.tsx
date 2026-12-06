import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ArenaBoard } from "@/components/features/arena/arena-board";
import { PageHeader } from "@/components/layout/page-header";
import { RoastCardSkeleton } from "@/components/ui/feedback";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import {
  getArenaFeed,
  getArenaRequestsFeed,
  getDailyRoastOfTheDay,
} from "@/services/arena.service";

export const metadata: Metadata = { title: "Public Arena" };

async function ArenaContent() {
  await connection();
  const viewer = await getOptionalActiveSession();
  const [feedPage, requestsPage, dailyRoast] = await Promise.all([
    getArenaFeed({
      sort: "recent",
      limit: 12,
      viewerUserId: viewer?.userId,
    }),
    getArenaRequestsFeed({
      limit: 12,
      viewerUserId: viewer?.userId,
    }),
    getDailyRoastOfTheDay(viewer?.userId),
  ]);

  return (
    <ArenaBoard
      currentUserId={viewer?.userId ?? null}
      dailyRoast={dailyRoast}
      initialRoasts={feedPage.items}
      initialRoastsCursor={feedPage.nextCursor}
      initialRoastsHasMore={feedPage.hasMore}
      initialRequests={requestsPage.items}
      initialRequestsCursor={requestsPage.nextCursor}
      initialRequestsHasMore={requestsPage.hasMore}
    />
  );
}

export default function ArenaPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Public Roast Arena"
        description="Browse public burns, step onto the hot seat, and trade clever jabs with the community."
        badge="Live Arena"
      />
      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2">
            <RoastCardSkeleton />
            <RoastCardSkeleton />
            <RoastCardSkeleton />
            <RoastCardSkeleton />
          </div>
        }
      >
        <ArenaContent />
      </Suspense>
    </div>
  );
}
