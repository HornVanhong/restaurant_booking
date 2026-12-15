import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetSessionForTests } from "@/lib/auth/session";

import * as admin from "./admin";
import * as booking from "./booking";
import * as owner from "./owner";

/*
 * Contract between the web app and the API (CHORE-038): every request the web app can make must be an operation in
 * docs/api/openapi.json, which OpenApiIT keeps identical to what the running API serves. A renamed path, a wrong method
 * or a typo in a URL fails here, before any browser test.
 */

type Operation = { method: string; template: string; pattern: RegExp };

// Vitest runs from apps/web.
const root = resolve(process.cwd(), "../..");
const spec = JSON.parse(readFileSync(join(root, "docs/api/openapi.json"), "utf8")) as {
  paths: Record<string, Record<string, unknown>>;
};
const operations: Operation[] = Object.entries(spec.paths).flatMap(([template, item]) =>
  Object.keys(item)
    .filter((m) => ["get", "post", "put", "patch", "delete"].includes(m))
    .map((m) => ({
      method: m.toUpperCase(),
      template,
      pattern: new RegExp(`^${template.replace(/\{[^}]+\}/g, "[^/]+")}$`),
    })),
);

/** The documented operation for a request, or undefined. */
function operationFor(method: string, url: string) {
  const path = new URL(url, "http://web.test").pathname;
  return operations.find((op) => op.method === method && op.pattern.test(path));
}

/** Stands in for any argument: an id, a slug, an options object, a file. */
const anything: unknown = new Proxy(
  {},
  {
    get: (_, key) => (key === Symbol.toPrimitive || key === "toString" ? () => "p1" : undefined),
  },
);

describe("web app requests match the API description", () => {
  let requests: { method: string; url: string }[];

  beforeEach(() => {
    resetSessionForTests();
    requests = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        requests.push({ method: (init?.method ?? "GET").toUpperCase(), url });
        const body = url.endsWith("/auth/refresh")
          ? { accessToken: "token", expiresIn: 900, user: { id: "u1", role: "CUSTOMER" } }
          : {};
        return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
      }),
    );
  });

  const modules = { admin, booking, owner } as Record<string, Record<string, unknown>>;
  const functions = Object.entries(modules).flatMap(([module, exports]) =>
    Object.entries(exports)
      .filter(([, value]) => typeof value === "function")
      .map(([name, fn]) => ({ module, name, fn: fn as (...args: unknown[]) => unknown })),
  );

  // Arguments that become part of the path must be real values, not the stand-in.
  const realArguments: Record<string, unknown[][]> = {
    moderate: [["approve"], ["reject"], ["suspend"], ["reinstate"]].map((action) => [anything, ...action, anything]),
  };

  it.each(functions.map((f) => [`${f.module}.${f.name}`, f] as const))("%s calls a documented operation", async (_, { name, fn }) => {
    for (const args of realArguments[name] ?? [[anything, anything, anything, anything]]) {
      try {
        await fn(...args);
      } catch {
        // A helper that does not call the API may reject the stand-in arguments; what matters is what it sent.
      }
    }
    for (const { method, url } of requests) {
      expect(operationFor(method, url), `${method} ${url} is not in docs/api/openapi.json`).toBeDefined();
    }
  });

  it("every API module function that is meant to call the API does", async () => {
    let calling = 0;
    for (const { name, fn } of functions) {
      requests = [];
      try {
        await fn(...(realArguments[name]?.[0] ?? [anything, anything, anything, anything]));
      } catch {
        // see above
      }
      if (requests.some((r) => !r.url.endsWith("/auth/refresh"))) calling += 1;
    }
    // Guards the test itself: if the stand-in arguments stopped working, nothing would be checked.
    expect(calling).toBeGreaterThanOrEqual(60);
  });

  it("literal API paths elsewhere in the app (sign-in, profile, server pages) are documented", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const file = join(dir, name);
        if (statSync(file).isDirectory()) walk(file);
        else if (/\.tsx?$/.test(name) && !/\.test\./.test(name)) files.push(file);
      }
    };
    walk(join(root, "apps/web/src"));

    const found: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      // apiFetch("/api/v1/...", { method: "X" }) with a literal path
      for (const m of source.matchAll(/apiFetch(?:<[^>]*>)?\(\s*"(\/api\/v1\/[^"]+)"(?:,\s*\{([^}]*)\})?/g)) {
        const method = /method:\s*"([A-Z]+)"/.exec(m[2] ?? "")?.[1] ?? "GET";
        found.push(`${method} ${m[1]}`);
      }
      // publicGet("/..."), the server-side reads, always GET under /api/v1
      for (const m of source.matchAll(/publicGet(?:<[^(]*>)?\(\s*[`"](\/[^`"$?]+(?:\$\{[^}]+\}[^`"$?]*)*)/g)) {
        found.push(`GET /api/v1${m[1].replace(/\$\{[^}]+\}/g, "p1")}`);
      }
      // the session refresh
      for (const m of source.matchAll(/REFRESH_URL\s*=\s*"([^"]+)"/g)) found.push(`POST ${m[1]}`);
    }
    expect(found.length).toBeGreaterThanOrEqual(10);
    const missing = found.filter((entry) => {
      const [method, url] = entry.split(" ");
      return !operationFor(method, url);
    });
    expect(missing).toEqual([]);
  });
});
