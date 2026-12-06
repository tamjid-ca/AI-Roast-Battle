import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { ModerationConsole } from "@/components/features/moderation/moderation-console";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, RoastCardSkeleton } from "@/components/ui/feedback";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { listAdminReports } from "@/services/moderation.service";

export const metadata: Metadata = {
  title: "Moderation Console",
  robots: { index: false, follow: false },
};

async function ModerationContent() {
  const session = await getOptionalActiveSession();
  if (!session) {
    redirect("/sign-in?callbackUrl=/admin/moderation");
  }

  if (session.role !== "moderator" && session.role !== "admin") {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Moderator Access Required"
        description="Your account does not have moderator or administrator permissions to review content reports."
      />
    );
  }

  const pendingReports = await listAdminReports("pending", 25);
  return <ModerationConsole initialReports={pendingReports} />;
}

export default function AdminModerationPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Moderation Queue"
        description="Review user reports, hide or remove policy violations, and suspend abusive accounts."
        badge="Admin / Mod"
      />
      <Suspense fallback={<RoastCardSkeleton />}>
        <ModerationContent />
      </Suspense>
    </div>
  );
}
