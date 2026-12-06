import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { BattlesHub } from "@/components/features/battles/battles-hub";
import { PageHeader } from "@/components/layout/page-header";
import { RoastCardSkeleton } from "@/components/ui/feedback";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { listBattles } from "@/services/battle.service";

export const metadata: Metadata = { title: "Roast Battles" };

async function loadBattlesHubData() {
  await connection();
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
        title="Roast Battles"
        description="Challenge friends, spin Roast Roulette, or host 4–8 player Group Roasts voted on by the community."
        badge="Battle Arena"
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
