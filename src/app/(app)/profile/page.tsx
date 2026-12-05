import type { Metadata } from "next";
import { User } from "lucide-react";
import { PhaseShellView } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <PhaseShellView
      title="Roaster Profile"
      description="View your username, avatar, roast preference, battle record, badges, and rank progression."
      phaseLabel="Phase 2"
      emptyTitle="User profiles activate in Phase 2"
      emptyDescription="Account authentication, profile editing, bio limits, and Cloudinary avatar management arrive in Phase 2."
      icon={User}
    />
  );
}
