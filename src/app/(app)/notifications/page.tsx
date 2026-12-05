import type { Metadata } from "next";
import { Bell } from "lucide-react";
import { PhaseShellView } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <PhaseShellView
      title="Notifications"
      description="Battle challenges, vote milestones, comments, revenge roasts, and rank updates."
      phaseLabel="Phase 8"
      emptyTitle="Activity alerts activate in Phase 8"
      emptyDescription="Paginated social and battle notifications will connect in Phase 8."
      icon={Bell}
    />
  );
}
