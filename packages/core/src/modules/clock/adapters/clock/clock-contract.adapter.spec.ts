import type { ClockPort } from "@repo/core/modules/clock/adapters/clock/clock.port";
import { FakeClockAdapter } from "@repo/core/modules/clock/adapters/clock/fake-clock.adapter";
import { SystemClockAdapter } from "@repo/core/modules/clock/adapters/clock/system-clock.adapter";
import { describe, expect, it } from "vitest";

describe.each([
  {
    name: "SystemClockAdapter",
    create: (): ClockPort => new SystemClockAdapter(),
  },
  { name: "FakeClockAdapter", create: (): ClockPort => new FakeClockAdapter() },
])("$name", ({ create }) => {
  it("answers a valid instant that never goes back", () => {
    const clock = create();

    const first = clock.now();
    const second = clock.now();

    expect(Number.isNaN(first.getTime())).toBe(false);
    expect(second.getTime()).toBeGreaterThanOrEqual(first.getTime());
  });

  it("answers a new date each time, so a caller cannot move the clock", () => {
    const clock = create();
    const first = clock.now();

    first.setTime(0);

    expect(clock.now().getTime()).not.toBe(0);
  });
});

describe("FakeClockAdapter", () => {
  it("stands still until it is set or advanced", () => {
    const clock = new FakeClockAdapter(new Date("2026-03-01T08:00:00Z"));

    expect(clock.now()).toEqual(new Date("2026-03-01T08:00:00Z"));
    clock.advance(5000);
    expect(clock.now()).toEqual(new Date("2026-03-01T08:00:05Z"));
    clock.set(new Date("2027-01-01T00:00:00Z"));
    expect(clock.now()).toEqual(new Date("2027-01-01T00:00:00Z"));
  });
});
