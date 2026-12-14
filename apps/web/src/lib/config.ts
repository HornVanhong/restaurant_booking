const DEFAULT_API_ORIGIN = "http://localhost:8080";

/**
 * Origin of the Spring Boot API, used only on the server (rewrites and health checks).
 * The browser never calls it directly: it calls same-origin `/api/v1/**`, which Next.js
 * rewrites to this origin (Phase 0 audit, A-1).
 */
export function resolveApiOrigin(value: string | undefined = process.env.API_ORIGIN): string {
  const raw = value?.trim() || DEFAULT_API_ORIGIN;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`API_ORIGIN is not a valid URL: "${raw}"`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`API_ORIGIN must use http or https: "${raw}"`);
  }
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error(`API_ORIGIN must be an origin without a path: "${raw}"`);
  }
  return url.origin;
}
