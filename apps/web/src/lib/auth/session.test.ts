import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAccessToken, onSessionChange, refreshSession, resetSessionForTests } from "./session";

const session = {
  accessToken: "access-1",
  tokenType: "Bearer",
  expiresIn: 900,
  user: { id: "u1", email: "a@b.co", displayName: "A", phone: null, role: "CUSTOMER", preferredLocale: "en", createdAt: "" },
};

function deferredFetch() {
  let resolve!: (r: Response) => void;
  const fetchMock = vi.fn(() => new Promise<Response>((r) => (resolve = r)));
  return { fetchMock, resolve: (r: Response) => resolve(r) };
}

describe("refreshSession (TC-030)", () => {
  beforeEach(() => resetSessionForTests());
  afterEach(() => resetSessionForTests());

  it("shares one request between concurrent callers", async () => {
    const { fetchMock, resolve } = deferredFetch();
    vi.stubGlobal("fetch", fetchMock);

    const calls = [refreshSession(), refreshSession(), refreshSession()];
    resolve(new Response(JSON.stringify(session), { status: 200 }));
    const results = await Promise.all(calls);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/auth/refresh", {
      method: "POST",
      headers: { "X-CSRF-Guard": "1" },
      credentials: "same-origin",
    });
    expect(results.every((r) => r?.accessToken === "access-1")).toBe(true);
    expect(getAccessToken()).toBe("access-1");
  });

  it("starts a new request after the previous one settled", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify(session), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await refreshSession();
    await refreshSession();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("serialises across tabs with the Web Locks API when available", async () => {
    const request = vi.fn((_name: string, cb: () => Promise<unknown>) => cb());
    vi.stubGlobal("navigator", { locks: { request } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(session), { status: 200 })));

    await refreshSession();

    expect(request).toHaveBeenCalledWith("rb-auth-refresh", expect.any(Function));
  });

  it("clears the session and notifies listeners when refresh is rejected or the network fails", async () => {
    const listener = vi.fn();
    onSessionChange(listener);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 401 })));
    expect(await refreshSession()).toBeNull();

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await refreshSession()).toBeNull();

    expect(getAccessToken()).toBeNull();
    expect(listener).toHaveBeenCalledWith(null);
  });
});
