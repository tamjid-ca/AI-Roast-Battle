"use client";

import * as React from "react";
import { Check, EyeOff, ShieldAlert, Trash2, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import type { ModerationAction, ReportStatus } from "@/models/report.model";
import type { EnrichedReportDTO } from "@/services/moderation.service";

interface ModerationConsoleProps {
  initialReports: EnrichedReportDTO[];
}

/** Moderator/admin console for reviewing reported UGC and taking enforcement actions. */
export function ModerationConsole({ initialReports }: ModerationConsoleProps) {
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] =
    React.useState<ReportStatus>("pending");
  const [reports, setReports] =
    React.useState<EnrichedReportDTO[]>(initialReports);
  const [notes, setNotes] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [loadingList, setLoadingList] = React.useState(false);

  const loadReports = async (status: ReportStatus) => {
    setStatusFilter(status);
    setLoadingList(true);
    try {
      const res = await fetch(`/api/admin/reports?status=${status}`);
      const json = (await res.json()) as { data?: EnrichedReportDTO[] };
      if (res.ok && json.data) {
        setReports(json.data);
      }
    } finally {
      setLoadingList(false);
    }
  };

  const handleAction = async (
    reportId: string,
    action: Exclude<ModerationAction, "none">
  ) => {
    setBusyId(reportId);
    try {
      const res = await fetch(`/api/admin/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          resolutionNote: notes[reportId] ?? "",
        }),
      });
      if (!res.ok) {
        toast({ title: "Moderation action failed", variant: "error" });
        return;
      }
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      toast({
        title: `Action applied: ${action.replace("_", " ")}`,
        variant: "success",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <Tabs
        value={statusFilter}
        onValueChange={(v) => void loadReports(v as ReportStatus)}
      >
        <TabsList className="bg-secondary">
          <TabsTrigger value="pending">Pending Queue</TabsTrigger>
          <TabsTrigger value="resolved_action_taken">Action Taken</TabsTrigger>
          <TabsTrigger value="resolved_dismissed">Dismissed</TabsTrigger>
        </TabsList>
      </Tabs>

      {loadingList ? (
        <p className="text-sm text-muted-foreground">Loading reports...</p>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="Moderation queue clear"
          description={`No reports with status "${statusFilter}".`}
        />
      ) : (
        <div className="space-y-4">
          {reports.map((report) => (
            <Card key={report.id} className="bg-card">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="crimson">{report.reason}</Badge>
                    <Badge variant="outline">{report.targetType}</Badge>
                    <span className="text-xs text-muted-foreground">
                      Reported by @
                      {report.reporter?.username ?? "unknown"}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    Target: @{report.targetPreview.authorUsername ?? "unknown"}{" "}
                    ({report.targetPreview.moderationStatus ?? "n/a"})
                  </span>
                </div>
                {report.details && (
                  <CardDescription className="pt-1">
                    Reporter note: {report.details}
                  </CardDescription>
                )}
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="rounded-lg border border-border bg-secondary/45 p-3 text-sm text-zinc-200">
                  {report.targetPreview.summary}
                </div>

                {statusFilter === "pending" && (
                  <Input
                    placeholder="Optional moderator resolution note..."
                    value={notes[report.id] ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({
                        ...prev,
                        [report.id]: e.target.value,
                      }))
                    }
                  />
                )}
              </CardContent>

              {statusFilter === "pending" ? (
                <CardFooter className="flex-wrap justify-end gap-2 bg-secondary/25">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={busyId === report.id}
                    onClick={() => void handleAction(report.id, "dismiss")}
                  >
                    <Check className="size-3" aria-hidden="true" />
                    Dismiss
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={busyId === report.id}
                    onClick={() => void handleAction(report.id, "hide_content")}
                  >
                    <EyeOff className="size-3" aria-hidden="true" />
                    Hide Content
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    disabled={busyId === report.id}
                    onClick={() =>
                      void handleAction(report.id, "remove_content")
                    }
                  >
                    <Trash2 className="size-3" aria-hidden="true" />
                    Remove Content
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    disabled={busyId === report.id}
                    onClick={() => void handleAction(report.id, "suspend_user")}
                  >
                    <UserX className="size-3" aria-hidden="true" />
                    Suspend Author
                  </Button>
                </CardFooter>
              ) : (
                <CardFooter className="justify-between bg-secondary/25 text-xs text-muted-foreground">
                  <span>Action: {report.resolutionAction}</span>
                  <span>{report.resolutionNote || "No note"}</span>
                </CardFooter>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
