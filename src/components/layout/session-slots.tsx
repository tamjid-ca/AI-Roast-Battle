import Link from "next/link";
import { LogIn } from "lucide-react";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { profileRepository } from "@/repositories/profile.repository";

async function loadSidebarProfile() {
  try {
    const session = await getOptionalActiveSession();
    if (!session) return null;
    const profile = await profileRepository.findByUserId(session.userId);
    return { session, profile };
  } catch {
    return null;
  }
}

export async function SidebarAccountSlot() {
  const data = await loadSidebarProfile();
  if (!data?.profile) {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-card p-3.5">
        <div className="space-y-1">
          <p className="font-heading text-sm font-semibold text-foreground">
            Ready for smoke?
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Sign in to save roasts, vote in battles, and claim rank points.
          </p>
        </div>
        <Button asChild variant="flame" size="sm" className="w-full">
          <Link href="/sign-in">
            <LogIn className="size-3.5" aria-hidden="true" />
            Sign In
          </Link>
        </Button>
      </div>
    );
  }

  const { profile } = data;
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-3.5">
      <Link
        href="/profile"
        className="flex items-center gap-3 rounded-lg transition-opacity hover:opacity-90"
      >
        <UserAvatar
          src={profile.avatarUrl}
          displayName={profile.displayName}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            {profile.displayName}
          </p>
          <p className="truncate font-mono text-xs text-muted-foreground">
            @{profile.username}
          </p>
        </div>
      </Link>
      <div className="flex items-center justify-between text-xs">
        <Badge variant="ember">{profile.rankTier}</Badge>
        <span className="font-mono text-muted-foreground">
          {profile.stats.allTimePoints} pts
        </span>
      </div>
      <SignOutButton />
    </div>
  );
}

export async function HeaderAuthSlot() {
  const data = await loadSidebarProfile();
  if (!data?.profile) {
    return (
      <Button asChild variant="outline" size="sm">
        <Link href="/sign-in">Sign In</Link>
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="outline" size="sm">
        <Link href="/profile">@{data.profile.username}</Link>
      </Button>
      <SignOutButton compact />
    </div>
  );
}
