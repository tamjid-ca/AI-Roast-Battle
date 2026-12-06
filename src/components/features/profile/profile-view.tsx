"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Calendar,
  Copy,
  Flame,
  Lock,
  Settings,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import {
  BlockUserButton,
  ReportDialogButton,
} from "@/components/features/moderation/report-block-actions";
import { FollowActions } from "@/components/features/profile/follow-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState, StatusBanner } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import type { PublicProfileViewDTO } from "@/services/profile.service";

/** Complete user identity, rank badges, and competitive stats view. */
export function ProfileView({
  profile,
  isOwner,
  isRestricted,
  isViewerAuthenticated = false,
  social = { followerCount: 0, followingCount: 0, isFollowing: false },
}: Omit<PublicProfileViewDTO, "isBlockedByViewer" | "social"> & {
  isViewerAuthenticated?: boolean;
  social?: PublicProfileViewDTO["social"];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const handleCopyProfileLink = async () => {
    const url = `${window.location.origin}/u/${profile.username}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({
        title: "Profile link copied",
        description: `@${profile.username} URL copied to clipboard.`,
        variant: "success",
      });
    } catch {
      toast({
        title: "Copy failed",
        description: url,
        variant: "error",
      });
    }
  };

  const memberSince = new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
  }).format(new Date(profile.createdAt));

  return (
    <div className="space-y-6">
      <Card className="border-border bg-card">
        <CardContent className="flex flex-col gap-6 pt-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <UserAvatar
              src={profile.avatarUrl}
              displayName={profile.displayName}
              size="lg"
            />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                  {profile.displayName}
                </h1>
                <Badge variant="ember">{profile.rankTier}</Badge>
                <Badge variant="outline">&ldquo;{profile.title}&rdquo;</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="font-mono text-zinc-300">
                  @{profile.username}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 capitalize">
                  <Flame className="size-3.5 text-orange-400" aria-hidden="true" />
                  Prefers {profile.roastPreference}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3.5" aria-hidden="true" />
                  Joined {memberSince}
                </span>
              </div>

              {!isRestricted && (
                <p className="max-w-xl text-sm leading-relaxed text-zinc-300">
                  {profile.bio || "No bio set yet. Talk some trash in settings."}
                </p>
              )}

              <FollowActions
                targetUserId={profile.userId}
                targetUsername={profile.username}
                isOwner={isOwner}
                isViewerAuthenticated={isViewerAuthenticated}
                initialFollowerCount={social.followerCount}
                initialFollowingCount={social.followingCount}
                initialIsFollowing={social.isFollowing}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyProfileLink}
            >
              <Copy className="size-3.5" aria-hidden="true" />
              Share Profile
            </Button>
            {isOwner ? (
              <Button asChild variant="flame" size="sm">
                <Link href="/settings">
                  <Settings className="size-3.5" aria-hidden="true" />
                  Edit Profile
                </Link>
              </Button>
            ) : (
              isViewerAuthenticated && (
                <>
                  <ReportDialogButton
                    targetType="user"
                    targetId={profile.userId}
                    isAuthenticated
                  />
                  <BlockUserButton
                    targetUserId={profile.userId}
                    targetUsername={profile.username}
                    isAuthenticated
                    onBlocked={() => router.push("/arena")}
                  />
                </>
              )
            )}
          </div>
        </CardContent>
      </Card>

      {isRestricted ? (
        <EmptyState
          icon={Lock}
          title="Followers-Only Profile"
          description={`@${profile.username} limits profile stats and battle history to followers.`}
        />
      ) : (
        <>
          {isOwner && profile.privacy.profileVisibility === "followers_only" && (
            <StatusBanner
              variant="info"
              title="Followers-only privacy active"
              description="Only you and your active followers can view your full bio and stats."
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="bg-card/90">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Trophy className="size-3.5 text-orange-400" aria-hidden="true" />
                  All-Time Points
                </CardDescription>
                <CardTitle className="font-mono text-2xl text-foreground">
                  {profile.stats.allTimePoints}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Season points: {profile.stats.seasonPoints}
              </CardContent>
            </Card>

            <Card className="bg-card/90">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Swords className="size-3.5 text-orange-400" aria-hidden="true" />
                  Battle Record
                </CardDescription>
                <CardTitle className="font-mono text-2xl text-foreground">
                  {profile.stats.battleWins}W – {profile.stats.battleLosses}L
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Win rate: {profile.stats.winRate}% ({profile.stats.battleDraws}{" "}
                draws)
              </CardContent>
            </Card>

            <Card className="bg-card/90">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Flame className="size-3.5 text-orange-400" aria-hidden="true" />
                  Win Streak
                </CardDescription>
                <CardTitle className="font-mono text-2xl text-foreground">
                  {profile.stats.currentStreak}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Best streak: {profile.stats.bestStreak}
              </CardContent>
            </Card>

            <Card className="bg-card/90">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Sparkles className="size-3.5 text-orange-400" aria-hidden="true" />
                  Roast Activity
                </CardDescription>
                <CardTitle className="font-mono text-2xl text-foreground">
                  {profile.stats.totalRoastsCreated}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Roasts received: {profile.stats.totalRoastsReceived}
              </CardContent>
            </Card>
          </div>

          <Card className="bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="size-4 text-orange-400" aria-hidden="true" />
                Earned Badges
              </CardTitle>
              <CardDescription>
                Badges unlock automatically from arena votes, battles, and
                streaks.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {profile.badges.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {profile.badges.map((badge) => (
                    <Badge key={badge} variant="ember">
                      {badge}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No badges earned yet. Publish a roast or win a 1v1 battle to
                  unlock your first badge.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
