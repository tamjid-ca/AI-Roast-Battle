"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import type { EnrichedNotificationDTO } from "@/services/notification.service";

interface NotificationsBoardProps {
  initialItems: EnrichedNotificationDTO[];
  initialUnreadCount: number;
  initialCursor: string | null;
  initialHasMore: boolean;
}

export function NotificationsBoard({
  initialItems,
  initialUnreadCount,
  initialCursor,
  initialHasMore,
}: NotificationsBoardProps) {
  const { toast } = useToast();
  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const [items, setItems] = React.useState(initialItems);
  const [unreadCount, setUnreadCount] = React.useState(initialUnreadCount);
  const [cursor, setCursor] = React.useState(initialCursor);
  const [hasMore, setHasMore] = React.useState(initialHasMore);
  const [loading, setLoading] = React.useState(false);
  const [markingAll, setMarkingAll] = React.useState(false);

  const loadNotifications = async (
    nextFilter: "all" | "unread",
    nextCursor?: string
  ) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ filter: nextFilter, limit: "20" });
      if (nextCursor) params.set("cursor", nextCursor);
      const res = await fetch(`/api/notifications?${params.toString()}`);
      const json = (await res.json()) as {
        data?: EnrichedNotificationDTO[];
        meta?: {
          unreadCount?: number;
          nextCursor?: string | null;
          hasMore?: boolean;
        };
      };
      if (!res.ok || !json.data) return;

      setItems((prev) => (nextCursor ? [...prev, ...json.data!] : json.data!));
      if (typeof json.meta?.unreadCount === "number") {
        setUnreadCount(json.meta.unreadCount);
      }
      setCursor(json.meta?.nextCursor ?? null);
      setHasMore(Boolean(json.meta?.hasMore));
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (nextFilter: "all" | "unread") => {
    setFilter(nextFilter);
    void loadNotifications(nextFilter);
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      const json = (await res.json()) as {
        data?: { unreadCount: number };
      };
      if (!res.ok) return;

      setUnreadCount(json.data?.unreadCount ?? 0);
      setItems((prev) =>
        filter === "unread"
          ? []
          : prev.map((item) => ({ ...item, isRead: true }))
      );
      toast({ title: "All notifications marked read", variant: "success" });
    } finally {
      setMarkingAll(false);
    }
  };

  const handleMarkOneRead = async (notification: EnrichedNotificationDTO) => {
    if (notification.isRead) return;
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: [notification.id] }),
      });
      const json = (await res.json()) as { data?: { unreadCount: number } };
      if (!res.ok) return;

      if (typeof json.data?.unreadCount === "number") {
        setUnreadCount(json.data.unreadCount);
      }
      setItems((prev) =>
        prev.map((item) =>
          item.id === notification.id ? { ...item, isRead: true } : item
        )
      );
    } catch {
      // Non-blocking
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={filter}
          onValueChange={(v) => handleFilterChange(v as "all" | "unread")}
        >
          <TabsList className="border border-white/10 bg-zinc-950">
            <TabsTrigger value="all">All Activity</TabsTrigger>
            <TabsTrigger value="unread" className="gap-1.5">
              Unread
              {unreadCount > 0 ? (
                <Badge variant="ember" className="px-1.5 py-0 text-[10px]">
                  {unreadCount}
                </Badge>
              ) : null}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={unreadCount === 0 || markingAll}
          onClick={() => void handleMarkAllRead()}
          className="gap-1.5"
        >
          {markingAll ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <CheckCheck className="size-3.5" aria-hidden="true" />
          )}
          Mark all read
        </Button>
      </div>

      {loading && items.length === 0 ? (
        <div className="flex items-center justify-center py-12 text-sm text-zinc-400">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Loading alerts...
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={
            filter === "unread"
              ? "All caught up"
              : "No notifications yet"
          }
          description="Followers, comments, revenge roasts, and 1v1 battle alerts appear here automatically."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <Card
              key={item.id}
              className={`border transition ${
                item.isRead
                  ? "border-white/10 bg-zinc-950/70"
                  : "border-orange-500/40 bg-orange-500/[0.06]"
              }`}
            >
              <CardContent className="flex items-center justify-between gap-3 py-3.5">
                <Link
                  href={item.linkUrl}
                  onClick={() => void handleMarkOneRead(item)}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <UserAvatar
                    src={item.actor?.avatarUrl}
                    displayName={item.actor?.displayName ?? "System"}
                    size="sm"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm text-zinc-100">{item.message}</p>
                    <p className="text-xs text-zinc-500">
                      {new Intl.DateTimeFormat("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      }).format(new Date(item.createdAt))}
                    </p>
                  </div>
                </Link>
                {!item.isRead && (
                  <span
                    className="size-2.5 shrink-0 rounded-full bg-orange-500"
                    aria-label="Unread alert"
                  />
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => void loadNotifications(filter, cursor ?? undefined)}
          >
            {loading ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : null}
            Load More Alerts
          </Button>
        </div>
      )}
    </div>
  );
}
