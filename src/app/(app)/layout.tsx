import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import {
  HeaderAuthSlot,
  SidebarAccountSlot,
} from "@/components/layout/session-slots";
import { Skeleton } from "@/components/ui/skeleton";

export default function AuthenticatedAppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <AppShell
      sidebarAccountSlot={
        <Suspense fallback={<Skeleton className="h-32 w-full rounded-xl" />}>
          <SidebarAccountSlot />
        </Suspense>
      }
      headerAuthSlot={
        <Suspense fallback={<Skeleton className="h-8 w-20 rounded-lg" />}>
          <HeaderAuthSlot />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
