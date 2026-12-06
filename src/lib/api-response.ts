import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: string, message: string, status = 400, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function ok<T>(data: T, meta?: Record<string, unknown>, status = 200) {
  return NextResponse.json(meta ? { data, meta } : { data }, { status });
}

export function fail(
  code: string,
  message: string,
  status = 400,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: details !== undefined ? { code, message, details } : { code, message },
    },
    { status }
  );
}

/** Map domain, validation, and MongoDB duplicate-key errors to safe API responses. */
export function handleApiError(error: unknown) {
  unstable_rethrow(error);

  if (error instanceof AppError) {
    return fail(error.code, error.message, error.status, error.details);
  }

  if (error instanceof ZodError) {
    return fail("VALIDATION_ERROR", "Invalid request data", 400, error.flatten());
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  ) {
    return fail("CONFLICT", "Resource already exists", 409);
  }

  console.error("Unhandled API error:", error);
  return fail("INTERNAL_ERROR", "Something went wrong on the server", 500);
}
