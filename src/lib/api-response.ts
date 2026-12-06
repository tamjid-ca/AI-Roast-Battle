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

/** Safely parse a JSON request body, throwing a 400 AppError on malformed JSON. */
export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(
      "INVALID_JSON",
      "Request body must be valid JSON",
      400
    );
  }
}

/** Map domain, validation, and MongoDB duplicate-key errors to safe API responses. */
export function handleApiError(error: unknown) {
  unstable_rethrow(error);

  if (error instanceof AppError) {
    return fail(error.code, error.message, error.status, error.details);
  }

  if (error instanceof SyntaxError) {
    return fail("INVALID_JSON", "Request body must be valid JSON", 400);
  }

  if (error instanceof ZodError) {
    return fail("VALIDATION_ERROR", "Invalid request data", 400, error.flatten());
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "CastError"
  ) {
    return fail("INVALID_ID", "Invalid resource identifier", 400);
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
