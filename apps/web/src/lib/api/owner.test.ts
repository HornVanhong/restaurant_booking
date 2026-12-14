import { afterEach, describe, expect, it, vi } from "vitest";

import { uploadImage } from "./owner";

describe("owner API calls (TC-131)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uploads a photo as multipart and lets the browser set the content type", async () => {
    // A fresh response per call: the client may first try to renew the session.
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["x"], "room.jpg", { type: "image/jpeg" });

    await uploadImage("r1", file, "Dining room");

    const [, init = {}] = fetchMock.mock.calls.find(([url]) => String(url).includes("/api/v1/owner/restaurants/r1/images"))!;
    expect(init.method).toBe("POST");
    const body = init.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get("altText")).toBe("Dining room");
    expect((body.get("file") as File).name).toBe("room.jpg");
    expect(new Headers(init.headers).has("Content-Type")).toBe(false);
  });
});
