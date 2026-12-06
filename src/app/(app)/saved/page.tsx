import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SavedRoastsBoard } from "@/components/features/social/saved-roasts-board";
import { PageHeader } from "@/components/layout/page-header";
import { RoastCardSkeleton } from "@/components/ui/feedback";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { listMySavedRoasts } from "@/services/saved-roast.service";

export const metadata: Metadata = { title: "Saved Roasts" };

async function SavedContent() {
  const session = await getOptionalActiveSession();
  if (!session) {
    redirect("/sign-in?callbackUrl=/saved");
  }

  const page = await listMySavedRoasts(session.userId, { limit: 15 });

  return (
    <SavedRoastsBoard
      currentUserId={session.userId}
      initialItems={page.items}
      initialCursor={page.nextCursor}
      initialHasMore={page.hasMore}
    />
  );
}

export default function SavedPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved Roasts"
        description="Your bookmarked community burns, AI lines, and selfie roasts."
        badge="Bookmarks"
      />
      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2">
            <RoastCardSkeleton />
            <RoastCardSkeleton />
          </div>
        }
      >
        <SavedContent />
      </Suspense>
    </div>
  );
}
