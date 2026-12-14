/**
 * A random key in the API's format `^[A-Za-z0-9_-]{1,100}$`. `getRandomValues` also works on a plain-http LAN address,
 * where `crypto.randomUUID` does not exist.
 */
export function newIdempotencyKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}
