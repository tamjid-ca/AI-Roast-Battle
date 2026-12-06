import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ProfileView } from "@/components/features/profile/profile-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { getPublicProfile } from "@/services/profile.service";

export const metadata: Metadata = { title: "Public Profile" };

async function PublicProfileContent({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  await connection();
  const { username } = await params;
  const viewer = await getOptionalActiveSession();
  const result = await getPublicProfile(username, viewer?.userId);

  if (!result) {
    notFound();
  }

  return (
    <ProfileView
      profile={result.profile}
      isOwner={result.isOwner}
      isRestricted={result.isRestricted}
      isViewerAuthenticated={Boolean(viewer)}
      social={result.social}
    />
  );
}

export default function PublicUserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
      <PublicProfileContent params={params} />
    </Suspense>
  );
}
