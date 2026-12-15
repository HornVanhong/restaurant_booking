import { describe, expect, it } from "vitest";

import { cuisinePhoto } from "./cuisinePhoto";

describe("cuisinePhoto (CHORE-024)", () => {
  it("matches admin slugs by keyword", () => {
    expect(cuisinePhoto("khmer")).toBe("/images/cuisines/khmer.jpg");
    expect(cuisinePhoto("caf")).toBe("/images/cuisines/cafe.jpg");
    expect(cuisinePhoto("Sushi-Bar")).toBe("/images/cuisines/japanese.jpg");
  });

  it("gives no photo rather than a repeated one", () => {
    expect(cuisinePhoto("zed-abc")).toBeUndefined();
  });
});
