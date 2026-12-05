import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileView } from "@/components/features/profile/profile-view";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getMyProfile } from "@/services/profile.service";

export const metadata: Metadata = { title: "Your Profile" };

async function MyProfileContent() {
  const session = await getOptionalActiveSession();
  if (!session) {
    redirect("/sign-in?callbackUrl=/profile");
  }

  const profile = await getMyProfile(session.userId);
  const { avatarPublicId: _hidden, ...safeProfile } = profile;
  void _hidden;

  return (
    <ProfileView
      profile={safeProfile}
      isOwner
      isRestricted={false}
    />
  );
}

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Roaster Profile"
        description="Your public identity, rank ladder progress, earned badges, and battle record."
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <MyProfileContent />
      </Suspense>
    </div>
  );
}
