import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: vi.fn().mockResolvedValue(undefined) }));

import { GET as live } from "./route";
import { GET as ready } from "./ready/route";

describe("GET /healthz", () => {
  it("reports UP without calling the API", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const res = await live();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "UP" });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("GET /healthz/ready", () => {
  it("checks the API readiness endpoint at API_ORIGIN", async () => {
    vi.stubEnv("API_ORIGIN", "http://api.test:9000");
    const fetchSpy = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);

    const res = await ready();

    expect(fetchSpy).toHaveBeenCalledWith("http://api.test:9000/actuator/health/readiness", expect.anything());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "UP", api: "UP" });
  });

  it("returns 503 when the API is not ready", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 503 })));

    const res = await ready();

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: "DOWN", api: "DOWN" });
  });

  it("returns 503 when the API is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    const res = await ready();

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: "DOWN", api: "UNREACHABLE" });
  });
});
