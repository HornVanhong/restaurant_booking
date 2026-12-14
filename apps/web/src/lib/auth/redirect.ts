/**
 * Accepts only same-site absolute paths as post-login redirect targets, so `?next=` cannot send users to another site
 * (`//evil.example`, `/\evil.example`, `https://…`).
 */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}
