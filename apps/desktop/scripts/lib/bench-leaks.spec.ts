import { describe, expect, it } from "vitest";

import { readLeak, slope } from "./bench-leaks.js";

const LIMIT = 0.05;
const rising = Array.from({ length: 20 }, (_value, index) => 10 + index * 0.1);

describe("a steady rise of memory", () => {
  it("measures the slope per cycle", () => {
    expect(slope([1, 2, 3, 4])).toBeCloseTo(1);
    expect(slope([4, 3, 2, 1])).toBeCloseTo(-1);
    expect(slope([5])).toBe(0);
  });

  it("is flagged", () => {
    const reading = readLeak(rising, LIMIT);

    expect(reading.leaking).toBe(true);
    expect(reading.slopeMbPerCycle).toBeCloseTo(0.1);
    expect(reading.risingShare).toBe(1);
  });

  it("is not a big first cycle, which is left out", () => {
    expect(readLeak([1, ...Array<number>(19).fill(50)], LIMIT).leaking).toBe(
      false,
    );
  });

  it("is not a flat line", () => {
    expect(readLeak(Array<number>(20).fill(10), LIMIT).leaking).toBe(false);
  });

  it("is not a rise under the limit", () => {
    const small = rising.map(
      (value, index) => value + index * 0.001 - index * 0.1,
    );

    expect(readLeak(small, LIMIT).leaking).toBe(false);
  });

  it("is not a jump that then stays flat", () => {
    const jump = [...Array<number>(10).fill(10), ...Array<number>(10).fill(15)];

    expect(readLeak(jump, LIMIT).leaking).toBe(false);
  });
});
