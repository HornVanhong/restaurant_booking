import { describe, expect, it } from "vitest";

import { directionsUrl } from "./maps";

describe("TC-216: directions link (FR-033)", () => {
  it.each([
    [11.5564, 104.9282, "11.5564%2C104.9282"],
    [0, 0, "0%2C0"],
    [-33.8688, 151.2093, "-33.8688%2C151.2093"],
    [11.556412, 104.928201, "11.556412%2C104.928201"],
  ])("%s, %s keeps the values unchanged", (latitude, longitude, destination) => {
    expect(directionsUrl(latitude, longitude)).toBe(
      `https://www.google.com/maps/dir/?api=1&destination=${destination}`,
    );
  });
});
