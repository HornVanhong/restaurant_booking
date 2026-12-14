import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAccessToken, resetSessionForTests, setSession } from "@/lib/auth/session";
import type { AuthResponse } from "@/lib/auth/types";

import { apiFetch } from "./client";
import { ApiError } from "./errors";

function session(token: string): AuthResponse {
  return {
    accessToken: token,
    tokenType: "Bearer",
    expiresIn: 900,
    user: { id: "u1", email: "a@b.co", displayName: "A", phone: null, role: "CUSTOMER", preferredLocale: "en", createdAt: "" },
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const problem = (status: number, code: string, detail = "d") =>
  new Response(JSON.stringify({ status, code, detail }), { status, headers: { "Content-Type": "application/problem+json" } });

function authHeader(call: unknown[]): string | null {
  return new Headers((call[1] as RequestInit).headers).get("Authorization");
}

describe("apiFetch (TC-031)", () => {
  beforeEach(() => resetSessionForTests());
  afterEach(() => resetSessionForTests());

  it("sends the access token", async () => {
    setSession(session("t1"));
    const fetchMock = vi.fn().mockResolvedValue(json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiFetch("/api/v1/me")).resolves.toEqual({ ok: true });
    expect(authHeader(fetchMock.mock.calls[0])).toBe("Bearer t1");
  });

  it("refreshes once on 401 and retries with the new token", async () => {
    setSession(session("expired"));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(problem(401, "UNAUTHENTICATED"))
      .mockResolvedValueOnce(json(session("fresh"))) // /auth/refresh
      .mockResolvedValueOnce(json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiFetch("/api/v1/me")).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/v1/auth/refresh");
    expect(authHeader(fetchMock.mock.calls[2])).toBe("Bearer fresh");
    expect(getAccessToken()).toBe("fresh");
  });

  it("clears the session and throws the 401 when refresh fails", async () => {
    setSession(session("expired"));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(problem(401, "UNAUTHENTICATED")).mockResolvedValueOnce(problem(401, "REFRESH_TOKEN_INVALID")),
    );

    const error = await apiFetch("/api/v1/me").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("UNAUTHENTICATED");
    expect(getAccessToken()).toBeNull();
  });

  it("does not refresh for unauthenticated calls and parses field errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 400, code: "VALIDATION_FAILED", detail: "x", errors: [{ field: "email", message: "bad" }] }), {
        status: 400,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const error = (await apiFetch("/api/v1/auth/login", { method: "POST", auth: false, json: {} }).catch((e) => e)) as ApiError;

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(authHeader(fetchMock.mock.calls[0])).toBeNull();
    expect(error.fieldErrors).toEqual([{ field: "email", message: "bad" }]);
  });

  it("reports network failures as ApiError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

    await expect(apiFetch("/x", { auth: false })).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  });
});
