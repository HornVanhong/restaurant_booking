import { describe, expect, it } from "vitest";

import { byFeatured, cuisinePhoto } from "./cuisinePhoto";

describe("cuisinePhoto (CHORE-024)", () => {
  it("matches admin slugs by keyword", () => {
    expect(cuisinePhoto("khmer")).toBe("/images/cuisines/khmer.jpg");
    expect(cuisinePhoto("caf")).toBe("/images/cuisines/cafe.jpg");
    expect(cuisinePhoto("Sushi-Bar")).toBe("/images/cuisines/japanese.jpg");
  });

  it("gives no photo rather than a repeated one", () => {
    expect(cuisinePhoto("zed-abc")).toBeUndefined();
  });

  it("puts featured cuisines first, Khmer leading, and keeps the order of the rest", () => {
    const sorted = ["zed", "caf", "alpha", "khmer", "italian"].map((slug) => ({ slug })).sort(byFeatured);
    expect(sorted.map((c) => c.slug)).toEqual(["khmer", "italian", "caf", "zed", "alpha"]);
  });
});
