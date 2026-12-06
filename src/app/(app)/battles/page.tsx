import { Suspense } from "react";
import type { Metadata } from "next";
import { BattlesHub } from "@/components/features/battles/battles-hub";
import { PageHeader } from "@/components/layout/page-header";
import { RoastCardSkeleton } from "@/components/ui/feedback";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { listBattles } from "@/services/battle.service";

export const metadata: Metadata = { title: "1v1 Battles" };

async function loadBattlesHubData() {
  const viewer = await getOptionalActiveSession();
  const initialPage = await listBattles(
    { status: "all", mode: "all", scope: "public", limit: 12 },
    viewer?.userId ?? null
  );
  return {
    viewerUserId: viewer?.userId ?? null,
    initialPage,
    serverNowMs: Date.now(),
  };
}

async function BattlesHubContent() {
  const { viewerUserId, initialPage, serverNowMs } =
    await loadBattlesHubData();

  return (
    <BattlesHub
      currentUserId={viewerUserId}
      initialBattles={initialPage.items}
      initialCursor={initialPage.nextCursor}
      initialHasMore={initialPage.hasMore}
      initialServerNowMs={serverNowMs}
    />
  );
}

export default function BattlesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="1v1 Roast Battles"
        description="Challenge friends or match random contenders to AI-generated 1v1 showdowns voted on by the community."
        badge="1v1 Arena"
      />
      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2">
            <RoastCardSkeleton />
            <RoastCardSkeleton />
          </div>
        }
      >
        <BattlesHubContent />
      </Suspense>
    </div>
  );
}
