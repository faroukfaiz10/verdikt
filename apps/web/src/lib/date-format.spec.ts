import { expect, it } from "vitest";

import { formatAgo, formatDay } from "~/lib/date-format";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

it("writes a day as its number and its short month", () => {
  expect(formatDay(Date.parse("2026-11-02T09:00:00.000Z"))).toBe("2 Nov");
  expect(formatDay(Date.parse("2026-10-14T09:00:00.000Z"))).toBe("14 Oct");
});

it("says now for less than a minute", () => {
  expect(formatAgo(0)).toBe("now");
  expect(formatAgo(59_000)).toBe("now");
});

it("says how long ago in the largest whole unit, up to months", () => {
  expect(formatAgo(5 * MINUTE_MS)).toBe("5m ago");
  expect(formatAgo(2 * HOUR_MS)).toBe("2h ago");
  expect(formatAgo(3 * DAY_MS)).toBe("3d ago");
  expect(formatAgo(45 * DAY_MS)).toBe("last mo.");
  expect(formatAgo(90 * DAY_MS)).toBe("3mo ago");
});
