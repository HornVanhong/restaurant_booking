import { describe, expect, it } from "vitest";

import { toApiSearch } from "./search";

describe("toApiSearch (TC-103)", () => {
  it("forwards valid known filters", () => {
    const params = {
      q: " noodle ",
      cuisine: "khmer",
      province: "KH-12",
      priceLevel: "2",
      partySize: "4",
      sort: "newest",
      page: "1",
    };
    const { query, ignored } = toApiSearch(params);
    expect(Object.fromEntries(query)).toEqual({ ...params, q: "noodle" });
    expect(ignored).toEqual([]);
  });

  it("drops and names invalid, unknown and repeated filters", () => {
    const { query, ignored } = toApiSearch({
      priceLevel: "9",
      partySize: "abc",
      province: "KH-26",
      size: "1000",
      cuisine: ["khmer", "thai"],
      q: "x".repeat(101),
      sort: "name",
    });
    expect(query.toString()).toBe("sort=name");
    expect(ignored.sort()).toEqual(["cuisine", "partySize", "priceLevel", "province", "q", "size"]);
  });

  it("treats empty form fields as no filter", () => {
    const { query, ignored } = toApiSearch({ q: "", cuisine: "", province: "", partySize: "  " });
    expect(query.toString()).toBe("");
    expect(ignored).toEqual([]);
  });
});
