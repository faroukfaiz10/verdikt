import { describe, expect, it } from "vitest";

import { floorOf } from "../src/protocol.js";

describe("floorOf", () => {
  it("gives the first releases that speak a protocol", () => {
    expect(floorOf(1)).toEqual({
      protocol: 1,
      firstAppVersion: "0.1.0",
      firstServerVersion: "0.1.0",
    });
  });

  it("gives the latest floor at or below a protocol it has no floor for", () => {
    expect(floorOf(7).protocol).toBe(1);
  });

  it("gives the oldest floor below every floor, since no release came before it", () => {
    expect(floorOf(0).firstAppVersion).toBe("0.1.0");
  });
});
