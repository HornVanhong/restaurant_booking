// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "./proxy";

function visit(path: string) {
  const response = proxy(new NextRequest(`http://localhost:3000${path}`));
  const location = response.headers.get("location");
  const url = location ? new URL(location) : null;
  return { to: url ? url.pathname + url.search : null, cookie: response.cookies.get("rb_locale")?.value };
}

describe("proxy: language chosen before the page is interactive (TC-181)", () => {
  it.each([
    ["/en/owner/restaurants/42/hours?lang=km", "/km/owner/restaurants/42/hours", "km"],
    ["/km/account/reservations?lang=en", "/en/account/reservations", "en"],
    ["/en?lang=km", "/km", "km"],
    ["/en/restaurants?q=amok&lang=km", "/km/restaurants?q=amok", "km"],
    ["/km/login?lang=km", "/km/login", "km"],
  ])("redirects %s and remembers the choice", (from, to, cookie) => {
    expect(visit(from)).toEqual({ to, cookie });
  });

  it("ignores a language it does not support", () => {
    expect(visit("/en/restaurants?lang=fr").to).toBeNull();
  });
});
