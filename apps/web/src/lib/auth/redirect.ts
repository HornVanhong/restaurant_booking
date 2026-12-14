/**
 * Accepts only same-site absolute paths as post-login redirect targets, so `?next=` cannot send users to another site
 * (`//evil.example`, `/\evil.example`, `https://…`).
 */
export function safeNext(next: string | null | undefined): string | null {
  // Browsers strip tabs and newlines from URLs, which would turn "/\t/evil.example" into "//evil.example".
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f\u007f]/.test(next)) {
    return null;
  }
  return next;
}
