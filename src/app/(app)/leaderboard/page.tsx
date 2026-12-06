import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { LeaderboardBoard } from "@/components/features/leaderboard/leaderboard-board";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getLeaderboard } from "@/services/leaderboard.service";

export const metadata: Metadata = { title: "Leaderboard" };

async function LeaderboardContent() {
  await connection();
  const initialData = await getLeaderboard({
    scope: "all_time",
    page: 1,
    limit: 25,
  });

  return <LeaderboardBoard initialData={initialData} />;
}

export default function LeaderboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Leaderboard"
        description="Track all-time and seasonal roaster standings, battle win rates, streaks, and rank tiers."
        badge="Rankings"
      />
      <Suspense fallback={<Skeleton className="h-[460px] w-full rounded-xl" />}>
        <LeaderboardContent />
      </Suspense>
    </div>
  );
}
