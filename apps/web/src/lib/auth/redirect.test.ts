import { describe, expect, it } from "vitest";

import { safeNext } from "./redirect";

describe("safeNext", () => {
  it.each(["/account", "/owner?tab=1"])("accepts same-site path %s", (p) => {
    expect(safeNext(p)).toBe(p);
  });

  it.each([null, undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "account"])(
    "rejects %s",
    (p) => {
      expect(safeNext(p)).toBeNull();
    },
  );
});
