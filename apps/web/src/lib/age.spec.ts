import { describe, expect, it } from "vitest";

import { formatAge, formatAgeOrDay } from "~/lib/age";

const NOW = new Date("2026-11-15T12:00:00.000Z");
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function ago(milliseconds: number): string {
  return formatAge(new Date(NOW.getTime() - milliseconds), NOW);
}

describe("formatAge", () => {
  it("says now under a minute, and for a time still to come", () => {
    expect(ago(0)).toBe("now");
    expect(ago(59 * SECOND)).toBe("now");
    expect(ago(-5 * MINUTE)).toBe("now");
  });

  it("counts minutes under an hour, and hours under a day", () => {
    expect(ago(MINUTE)).toBe("1m");
    expect(ago(4 * MINUTE + 59 * SECOND)).toBe("4m");
    expect(ago(59 * MINUTE)).toBe("59m");
    expect(ago(HOUR)).toBe("1h");
    expect(ago(23 * HOUR + 59 * MINUTE)).toBe("23h");
  });

  it("says Yesterday under two days, then counts days, then weeks", () => {
    expect(ago(DAY)).toBe("Yesterday");
    expect(ago(2 * DAY - 1)).toBe("Yesterday");
    expect(ago(2 * DAY)).toBe("2d");
    expect(ago(7 * DAY - 1)).toBe("6d");
    expect(ago(7 * DAY)).toBe("1w");
    expect(ago(29 * DAY)).toBe("4w");
  });

  it("counts months from thirty days", () => {
    expect(ago(30 * DAY)).toBe("1mo");
    expect(ago(59 * DAY)).toBe("1mo");
    expect(ago(60 * DAY)).toBe("2mo");
    expect(ago(200 * DAY)).toBe("6mo");
  });
});

function agoOrDay(milliseconds: number): string {
  return formatAgeOrDay(new Date(NOW.getTime() - milliseconds), NOW);
}

describe("formatAgeOrDay", () => {
  it("gives the age under two days", () => {
    expect(agoOrDay(0)).toBe("now");
    expect(agoOrDay(4 * MINUTE)).toBe("4m");
    expect(agoOrDay(2 * HOUR)).toBe("2h");
    expect(agoOrDay(DAY)).toBe("Yesterday");
    expect(agoOrDay(47 * HOUR + 59 * MINUTE)).toBe("Yesterday");
  });

  it("gives the day from two days on, the year left out", () => {
    expect(agoOrDay(48 * HOUR)).toBe("13 Nov");
    expect(formatAgeOrDay(new Date("2025-12-31T10:00:00.000Z"), NOW)).toBe(
      "31 Dec",
    );
  });
});
