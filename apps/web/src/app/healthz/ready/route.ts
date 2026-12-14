import { connection } from "next/server";

import { resolveApiOrigin } from "@/lib/config";

const TIMEOUT_MS = 2000;

/** Readiness: the web server can reach a ready API (which includes its database check). */
export async function GET(): Promise<Response> {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  try {
    const res = await fetch(`${resolveApiOrigin()}/actuator/health/readiness`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const api = res.ok ? "UP" : "DOWN";
    return Response.json({ status: api, api }, { status: res.ok ? 200 : 503, headers });
  } catch {
    return Response.json({ status: "DOWN", api: "UNREACHABLE" }, { status: 503, headers });
  }
}
