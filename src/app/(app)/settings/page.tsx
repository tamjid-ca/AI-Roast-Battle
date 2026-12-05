import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ProfileEditor } from "@/components/features/profile/profile-editor";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getMyProfile } from "@/services/profile.service";

export const metadata: Metadata = { title: "Settings & Privacy" };

async function SettingsContent() {
  const session = await getOptionalActiveSession();
  if (!session) {
    redirect("/sign-in?callbackUrl=/settings");
  }

  const profile = await getMyProfile(session.userId);
  return <ProfileEditor initialProfile={profile} />;
}

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Privacy"
        description="Edit your display name, bio, Cloudinary avatar, roast preference, and battle privacy."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/profile">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              View Profile
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}
