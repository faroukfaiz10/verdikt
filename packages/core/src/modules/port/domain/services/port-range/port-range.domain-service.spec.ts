import { PortRangeDomainService } from "@repo/core/modules/port/domain/services/port-range/port-range.domain-service";
import { describe, expect, it } from "vitest";

describe("PortRangeDomainService", () => {
  const ranges = new PortRangeDomainService();

  it("starts at 4300 when no range is taken", () => {
    expect(ranges.lowestFree([])).toBe(4300);
  });

  it("gives the lowest base no range holds, a step of ten at a time", () => {
    expect(ranges.lowestFree([4300, 4320, 4310, 4340])).toBe(4330);
  });

  it("goes up to 32750, below the ephemeral ports, and gives none past it", () => {
    const all = Array.from({ length: 2846 }, (_, index) => 4300 + index * 10);

    expect(ranges.lowestFree(all.slice(0, -1))).toBe(32_750);
    expect(ranges.lowestFree(all)).toBeNull();
  });
});
