/**
 * USD price text → the API's two-decimal string, or null when it isn't one (NFR-010). String work only: a price never
 * becomes a floating-point number.
 */
export function normalizeAmount(text: string): string | null {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const whole = match[1].replace(/^0+(?=\d)/, "");
  return `${whole}.${(match[2] ?? "").padEnd(2, "0")}`;
}
