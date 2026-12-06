import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { BattleDetailView } from "@/components/features/battles/battle-detail-view";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { AppError } from "@/lib/api-response";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getBattleDetail } from "@/services/battle.service";

export const metadata: Metadata = { title: "Battle Room" };

async function loadBattleDetailData(
  params: Promise<{ id: string }>,
  searchParams: Promise<{ inviteCode?: string }>
) {
  const [{ id }, query, viewer] = await Promise.all([
    params,
    searchParams,
    getOptionalActiveSession(),
  ]);
  const battle = await getBattleDetail(
    id,
    viewer?.userId ?? null,
    query.inviteCode
  );
  return {
    viewerUserId: viewer?.userId ?? null,
    inviteCode: query.inviteCode,
    battle,
    serverNowMs: Date.now(),
  };
}

async function BattleDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ inviteCode?: string }>;
}) {
  let loaded;
  try {
    loaded = await loadBattleDetailData(params, searchParams);
  } catch (error) {
    if (error instanceof AppError && error.code === "BATTLE_NOT_FOUND") {
      notFound();
    }
    if (error instanceof AppError && error.code === "BLOCKED_INTERACTION") {
      return (
        <StatusBanner
          variant="error"
          title="Restricted Battle"
          description="This battle involves a blocked user and cannot be viewed."
        />
      );
    }
    throw error;
  }

  return (
    <BattleDetailView
      currentUserId={loaded.viewerUserId}
      initialBattle={loaded.battle}
      initialInviteCode={loaded.inviteCode}
      initialServerNowMs={loaded.serverNowMs}
    />
  );
}

export default function BattleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ inviteCode?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <PageHeader
          title="Battle Room"
          description="Follow matchup submissions, generated roasts, and live community vote totals."
          badge="1v1 Showdown"
        />
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link href="/battles">
            <ArrowLeft className="size-4" />
            All Battles
          </Link>
        </Button>
      </div>

      <Suspense fallback={<Skeleton className="h-[460px] w-full rounded-xl" />}>
        <BattleDetailContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
