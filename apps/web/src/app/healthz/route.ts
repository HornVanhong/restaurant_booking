import { connection } from "next/server";

/** Liveness: the web server is running. Does not depend on the API. */
export async function GET(): Promise<Response> {
  await connection();
  return Response.json({ status: "UP" }, { headers: { "Cache-Control": "no-store" } });
}
