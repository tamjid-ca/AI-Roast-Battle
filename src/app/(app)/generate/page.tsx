import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { RoastGeneratorStudio } from "@/components/features/generator/roast-generator-studio";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { profileRepository } from "@/repositories/profile.repository";
import { listMyRoasts } from "@/services/roast.service";

export const metadata: Metadata = { title: "AI Roast Generator" };

async function GenerateContent() {
  await connection();
  const session = await getOptionalActiveSession();
  if (!session) {
    return (
      <RoastGeneratorStudio
        isAuthenticated={false}
        defaultStyle="savage"
        profileBio=""
        initialSavedRoasts={[]}
      />
    );
  }

  const [profile, savedRoasts] = await Promise.all([
    profileRepository.findByUserId(session.userId),
    listMyRoasts(session.userId),
  ]);

  return (
    <RoastGeneratorStudio
      isAuthenticated
      defaultStyle={profile?.roastPreference ?? "savage"}
      profileBio={profile?.bio ?? ""}
      initialSavedRoasts={savedRoasts}
    />
  );
}

export default function GeneratePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Roast Generator"
        description="Feed a bio or quirk, pick your heat intensity and comedic style, and get 3–5 custom roasts powered by OpenRouter."
        badge="OpenRouter AI"
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <GenerateContent />
      </Suspense>
    </div>
  );
}
