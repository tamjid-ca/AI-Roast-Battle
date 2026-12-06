import Link from "next/link";
import { connection } from "next/server";
import { Bell, LogIn } from "lucide-react";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getOptionalActiveSession } from "@/lib/auth-guards";
import { profileRepository } from "@/repositories/profile.repository";
import { getUnreadNotificationCount } from "@/services/notification.service";

async function loadSidebarProfile() {
  try {
    await connection();
    const session = await getOptionalActiveSession();
    if (!session) return null;
    const [profile, unreadCount] = await Promise.all([
      profileRepository.findByUserId(session.userId),
      getUnreadNotificationCount(session.userId),
    ]);
    return { session, profile, unreadCount };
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
        <div className="flex items-center gap-2">
          {data.unreadCount > 0 ? (
            <Link
              href="/notifications"
              className="inline-flex items-center gap-1 rounded-full border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 font-mono text-[11px] text-orange-300"
              aria-label={`${data.unreadCount} unread notifications`}
            >
              <Bell className="size-3" aria-hidden="true" />
              {data.unreadCount}
            </Link>
          ) : null}
          <span className="font-mono text-muted-foreground">
            {profile.stats.allTimePoints} pts
          </span>
        </div>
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
      {data.unreadCount > 0 ? (
        <Button asChild variant="outline" size="xs" className="border-orange-500/40 text-orange-300">
          <Link href="/notifications" className="gap-1">
            <Bell className="size-3.5" aria-hidden="true" />
            <span>{data.unreadCount}</span>
          </Link>
        </Button>
      ) : null}
      <Button asChild variant="outline" size="sm">
        <Link href="/profile">@{data.profile.username}</Link>
      </Button>
      <SignOutButton compact />
    </div>
  );
}
