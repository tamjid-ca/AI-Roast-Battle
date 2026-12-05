import {
  Bell,
  Bookmark,
  Flame,
  Settings,
  Sparkles,
  Swords,
  Trophy,
  User,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  mobilePrimary?: boolean;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: "Arena", href: "/arena", icon: Flame, mobilePrimary: true },
  { label: "Roast AI", href: "/generate", icon: Sparkles, mobilePrimary: true },
  { label: "Battles", href: "/battles", icon: Swords, mobilePrimary: true },
  { label: "Ranks", href: "/leaderboard", icon: Trophy, mobilePrimary: true },
];

export const SECONDARY_NAV_ITEMS: NavItem[] = [
  { label: "Saved", href: "/saved", icon: Bookmark },
  { label: "Alerts", href: "/notifications", icon: Bell },
  { label: "Profile", href: "/profile", icon: User, mobilePrimary: true },
  { label: "Settings", href: "/settings", icon: Settings },
];

export const ALL_APP_NAV_ITEMS: NavItem[] = [
  ...PRIMARY_NAV_ITEMS,
  ...SECONDARY_NAV_ITEMS,
];
