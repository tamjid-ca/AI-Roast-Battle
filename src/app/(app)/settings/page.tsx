import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { PhaseShellView } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = { title: "Settings & Privacy" };

export default function SettingsPage() {
  return (
    <PhaseShellView
      title="Settings & Privacy"
      description="Control profile visibility, challenge permissions, blocked users, and account security."
      phaseLabel="Phase 2"
      emptyTitle="Account settings activate in Phase 2"
      emptyDescription="Privacy toggles, roast-style defaults, and account security controls will connect in Phase 2."
      icon={Settings}
    />
  );
}
