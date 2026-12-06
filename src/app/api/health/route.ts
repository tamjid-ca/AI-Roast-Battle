import { NextResponse } from "next/server";
import { checkSystemHealth } from "@/services/health.service";

export async function GET(request: Request) {
  // Touch request metadata so Cache Components keeps health checks runtime-dynamic.
  void request.url;

  const report = await checkSystemHealth();
  const statusCode = report.status === "ok" ? 200 : 503;

  return NextResponse.json(
    report.status === "ok"
      ? { data: report }
      : {
          data: report,
          error: {
            code: "SERVICE_DEGRADED",
            message: "Database or required environment configuration is not ready",
          },
        },
    {
      status: statusCode,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
