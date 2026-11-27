import { describe, expect, it } from "vitest";

import { formatCount } from "~/lib/count";

describe("formatCount", () => {
  it("writes a count with its thousands grouped", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(200)).toBe("200");
    expect(formatCount(12_500)).toBe("12,500");
  });
});
