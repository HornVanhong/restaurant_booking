import { describe, expect, it } from "vitest";

import { en } from "./messages/en";
import { km } from "./messages/km";

/** Every string of a catalog by its dot path. */
function flatten(node: object, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string" ? [[`${prefix}${key}`, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  );
}

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe("message catalogs (TC-100)", () => {
  const english = new Map(flatten(en));
  const khmer = new Map(flatten(km));

  it("have the same keys", () => {
    expect([...khmer.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("have no empty strings", () => {
    for (const [key, value] of [...english, ...khmer]) expect(value.trim(), key).not.toBe("");
  });

  it("use the same placeholders for each key", () => {
    for (const [key, value] of english) expect(placeholders(khmer.get(key)!), key).toEqual(placeholders(value));
  });
});
