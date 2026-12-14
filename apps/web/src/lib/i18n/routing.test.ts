import { describe, expect, it } from "vitest";

import { safeNext } from "@/lib/auth/redirect";

import { ensureLocale, localeFromPath, localizePath, resolveLocale } from "./config";

describe("locale routing rules (TC-102)", () => {
  it("prefers the path, then the cookie, then Accept-Language, then English", () => {
    expect(resolveLocale({ pathLocale: "en", cookie: "km", acceptLanguage: "km" })).toBe("en");
    expect(resolveLocale({ cookie: "km", acceptLanguage: "en" })).toBe("km");
    expect(resolveLocale({ acceptLanguage: "km-KH,en;q=0.8" })).toBe("km");
    expect(resolveLocale({ acceptLanguage: "fr, en;q=0.3, km;q=0.9" })).toBe("km");
    expect(resolveLocale({ acceptLanguage: "km;q=0, fr" })).toBe("en");
    expect(resolveLocale({})).toBe("en");
  });

  it("ignores a cookie that is not a supported language", () => {
    expect(resolveLocale({ cookie: "<script>", acceptLanguage: "km" })).toBe("km");
    expect(localeFromPath("/fr/restaurants")).toBeUndefined();
  });

  it("localizes paths and keeps the query", () => {
    expect(localizePath("/", "km")).toBe("/km");
    expect(localizePath("/account?tab=1", "km")).toBe("/km/account?tab=1");
    expect(localizePath("/en/restaurants?q=x", "km")).toBe("/km/restaurants?q=x");
    expect(localizePath("/en", "km")).toBe("/km");
  });

  it("adds the locale to a safe next path and drops an unsafe one", () => {
    expect(ensureLocale(safeNext("/account")!, "km")).toBe("/km/account");
    expect(ensureLocale(safeNext("/en/account")!, "km")).toBe("/en/account");
    for (const unsafe of ["//evil.example", "https://evil.example", "/\\evil.example", "/\t/evil.example"]) {
      expect(safeNext(unsafe), JSON.stringify(unsafe)).toBeNull();
    }
  });
});
