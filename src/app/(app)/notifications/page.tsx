import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NotificationsBoard } from "@/components/features/social/notifications-board";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { listMyNotifications } from "@/services/notification.service";

export const metadata: Metadata = { title: "Notifications" };

async function NotificationsContent() {
  const session = await getOptionalActiveSession();
  if (!session) {
    redirect("/sign-in?callbackUrl=/notifications");
  }

  const page = await listMyNotifications(session.userId, {
    filter: "all",
    limit: 20,
  });

  return (
    <NotificationsBoard
      initialItems={page.items}
      initialUnreadCount={page.unreadCount}
      initialCursor={page.nextCursor}
      initialHasMore={page.hasMore}
    />
  );
}

export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Followers, roast comments, revenge drops, and 1v1 battle alerts."
        badge="Activity"
      />
      <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-xl" />}>
        <NotificationsContent />
      </Suspense>
    </div>
  );
}
