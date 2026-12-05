import type { Metadata } from "next";
import { Trophy } from "lucide-react";
import { PhaseShellView } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <PhaseShellView
      title="Leaderboard"
      description="Track all-time and seasonal point leaders, rank tiers, win streaks, and earned badges."
      phaseLabel="Phase 5"
      emptyTitle="Competitive rankings activate in Phase 5"
      emptyDescription="Fire, Mid, and Trash voting, PointLedger awards, and MongoDB leaderboard aggregations arrive in Phase 5."
      icon={Trophy}
    />
  );
}
