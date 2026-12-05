"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, Menu, Sparkles } from "lucide-react";
import { cn } from "cn";
import { BrandMark } from "@/components/ui/brand-mark";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  ALL_APP_NAV_ITEMS,
  PRIMARY_NAV_ITEMS,
  SECONDARY_NAV_ITEMS,
  type NavItem,
} from "@/components/layout/nav-items";

function NavLink({
  item,
  active,
  onSelect,
}: {
  item: NavItem;
  active: boolean;
  onSelect?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onSelect}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "bg-orange-500/15 text-orange-300 ring-1 ring-orange-500/30"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
      )}
    >
      <Icon
        className={cn(
          "size-4 shrink-0",
          active ? "text-orange-400" : "text-muted-foreground"
        )}
        aria-hidden="true"
      />
      <span>{item.label}</span>
    </Link>
  );
}

function ActiveNavLink({
  item,
  onSelect,
}: {
  item: NavItem;
  onSelect?: () => void;
}) {
  const pathname = usePathname();
  return <NavLink item={item} active={pathname === item.href} onSelect={onSelect} />;
}

function SafeNavLink({
  item,
  onSelect,
}: {
  item: NavItem;
  onSelect?: () => void;
}) {
  return (
    <React.Suspense fallback={<NavLink item={item} active={false} onSelect={onSelect} />}>
      <ActiveNavLink item={item} onSelect={onSelect} />
    </React.Suspense>
  );
}

function MobileTab({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-w-14 flex-col items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors",
        active
          ? "text-orange-400"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      <Icon className="size-4.5" aria-hidden="true" />
      <span>{item.label}</span>
    </Link>
  );
}

function ActiveMobileTab({ item }: { item: NavItem }) {
  const pathname = usePathname();
  return <MobileTab item={item} active={pathname === item.href} />;
}

/** Shared responsive dark application shell for authenticated/interactive routes. */
export function AppShell({
  children,
  sidebarAccountSlot,
  headerAuthSlot,
}: {
  children: React.ReactNode;
  sidebarAccountSlot?: React.ReactNode;
  headerAuthSlot?: React.ReactNode;
}) {
  const [menuOpen, setMenuOpen] = React.useState(false);

  const mobileTabs = ALL_APP_NAV_ITEMS.filter((item) => item.mobilePrimary);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
        <div className="flex h-16 items-center px-5">
          <BrandMark href="/" />
        </div>
        <Separator />
        <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-6 p-4">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Battleground
            </p>
            {PRIMARY_NAV_ITEMS.map((item) => (
              <SafeNavLink key={item.href} item={item} />
            ))}
          </div>

          <div className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Account
            </p>
            {SECONDARY_NAV_ITEMS.map((item) => (
              <SafeNavLink key={item.href} item={item} />
            ))}
          </div>
        </nav>

        <div className="p-4">
          {sidebarAccountSlot ?? (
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
          )}
        </div>
      </aside>

      {/* Main viewport column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 md:hidden">
            <BrandMark href="/" />
          </div>

          <div className="hidden items-center gap-2 text-xs text-muted-foreground md:flex">
            <span className="inline-block size-2 rounded-full bg-orange-500" />
            <span>Dark Arena · Season 1 Staging</span>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="flame" size="sm">
              <Link href="/generate">
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Get Roasted</span>
                <span className="sm:hidden">Roast</span>
              </Link>
            </Button>

            <div className="hidden sm:inline-flex">
              {headerAuthSlot ?? (
                <Button asChild variant="outline" size="sm">
                  <Link href="/sign-in">Sign In</Link>
                </Button>
              )}
            </div>

            {/* Mobile overflow navigation dialog */}
            <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu className="size-5" aria-hidden="true" />
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-sm">
                <DialogHeader>
                  <DialogTitle>Navigation</DialogTitle>
                  <DialogDescription>
                    Jump to any section of AI Roast Battle.
                  </DialogDescription>
                </DialogHeader>
                <nav
                  aria-label="Mobile menu navigation"
                  className="flex flex-col gap-1"
                >
                  {ALL_APP_NAV_ITEMS.map((item) => (
                    <SafeNavLink
                      key={item.href}
                      item={item}
                      onSelect={() => setMenuOpen(false)}
                    />
                  ))}
                </nav>
                <Separator />
                <Button
                  asChild
                  variant="flame"
                  className="w-full"
                  onClick={() => setMenuOpen(false)}
                >
                  <Link href="/sign-in">
                    <LogIn className="size-4" aria-hidden="true" />
                    Sign In / Create Account
                  </Link>
                </Button>
              </DialogContent>
            </Dialog>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile quick tabs"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border bg-background/95 px-2 backdrop-blur-md md:hidden"
      >
        {mobileTabs.map((item) => (
          <React.Suspense
            key={item.href}
            fallback={<MobileTab item={item} active={false} />}
          >
            <ActiveMobileTab item={item} />
          </React.Suspense>
        ))}
      </nav>
    </div>
  );
}
