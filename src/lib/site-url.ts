/** Resolve normalized public application origin URL for metadata, robots, and sitemaps. */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) {
    return "http://localhost:3000";
  }

  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:3000";
  }
}
