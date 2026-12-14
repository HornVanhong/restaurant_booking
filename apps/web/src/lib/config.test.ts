import { describe, expect, it } from "vitest";

import { resolveApiOrigin } from "./config";

describe("resolveApiOrigin", () => {
  it("defaults to the local API when unset or blank", () => {
    expect(resolveApiOrigin(undefined)).toBe("http://localhost:8080");
    expect(resolveApiOrigin("  ")).toBe("http://localhost:8080");
  });

  it("normalises a valid origin", () => {
    expect(resolveApiOrigin("http://api:8080")).toBe("http://api:8080");
    expect(resolveApiOrigin("https://api.example.com/")).toBe("https://api.example.com");
  });

  it.each([
    ["not a url", "not a valid URL"],
    ["ftp://api:21", "must use http or https"],
    ["http://api:8080/api/v1", "without a path"],
    ["http://api:8080/?x=1", "without a path"],
  ])("rejects %s", (value, message) => {
    expect(() => resolveApiOrigin(value)).toThrow(message);
  });
});
