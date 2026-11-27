import { describe, expect, it } from "vitest";

import { theirDevices, theirDevicesAre } from "~/lib/device-count";

describe("theirDevices", () => {
  it.each([
    [1, "their device"],
    [2, "their 2 devices"],
    [0, "their 0 devices"],
    [1200, "their 1,200 devices"],
  ])("says %i as %s", (count, expected) => {
    expect(theirDevices(count)).toBe(expected);
  });
});

describe("theirDevicesAre", () => {
  it.each([
    [1, "their device is"],
    [2, "their 2 devices are"],
  ])("picks the verb for %i", (count, expected) => {
    expect(theirDevicesAre(count)).toBe(expected);
  });
});
