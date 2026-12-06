"use client";

import * as React from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  React.useEffect(() => {
    console.error("Global error boundary caught:", error);
  }, [error]);

  const handleRetry = retry ?? reset;

  return (
    <html lang="en" className="dark">
      <head>
        <title>Critical Error | AI Roast Battle</title>
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#09090b",
          color: "#fafafa",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          padding: "1rem",
        }}
      >
        <main
          style={{
            maxWidth: "28rem",
            width: "100%",
            borderRadius: "1rem",
            border: "1px solid rgba(255,255,255,0.12)",
            backgroundColor: "#111114",
            padding: "1.75rem",
            textAlign: "center",
          }}
        >
          <p
            style={{
              margin: "0 0 0.5rem 0",
              fontSize: "0.75rem",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#fb923c",
              fontWeight: 600,
            }}
          >
            AI Roast Battle
          </p>
          <h1 style={{ margin: "0 0 0.5rem 0", fontSize: "1.25rem" }}>
            Something went sideways
          </h1>
          <p
            style={{
              margin: "0 0 1.25rem 0",
              fontSize: "0.875rem",
              color: "#a1a1aa",
              lineHeight: 1.5,
            }}
          >
            A critical rendering error occurred. Reload or retry to re-enter the
            arena.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
            {handleRetry && (
              <button
                type="button"
                onClick={() => handleRetry()}
                style={{
                  cursor: "pointer",
                  border: "none",
                  borderRadius: "0.5rem",
                  backgroundColor: "#f97316",
                  color: "#09090b",
                  fontWeight: 600,
                  padding: "0.55rem 1rem",
                  fontSize: "0.875rem",
                }}
              >
                Try Again
              </button>
            )}
            <Link
              href="/"
              style={{
                borderRadius: "0.5rem",
                border: "1px solid rgba(255,255,255,0.15)",
                color: "#fafafa",
                textDecoration: "none",
                padding: "0.55rem 1rem",
                fontSize: "0.875rem",
              }}
            >
              Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
