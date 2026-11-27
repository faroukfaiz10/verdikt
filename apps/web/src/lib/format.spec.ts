import { expect, it } from "vitest";

import {
  formatChange,
  formatCount,
  formatPercent,
  formatSeconds,
} from "~/lib/format";

it("writes a count with its thousands separators", () => {
  expect(formatCount(1284)).toBe("1,284");
  expect(formatCount(1)).toBe("1");
});

it("writes seconds to the tenth", () => {
  expect(formatSeconds(9.2)).toBe("9.2");
  expect(formatSeconds(3)).toBe("3.0");
  expect(formatSeconds(1234.56)).toBe("1,234.6");
});

it("signs a change of lines, with the typographic minus for what was removed", () => {
  expect(formatChange(2)).toBe("+2");
  expect(formatChange(1200)).toBe("+1,200");
  expect(formatChange(-1)).toBe("−1");
  expect(formatChange(-0)).toBe("−0");
  expect(formatChange(0)).toBe("+0");
});

it("writes a ratio as a whole percentage", () => {
  expect(formatPercent(1.78255)).toBe("178%");
  expect(formatPercent(0.25)).toBe("25%");
  expect(formatPercent(6)).toBe("600%");
  expect(formatPercent(1)).toBe("100%");
});
