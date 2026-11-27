import { FakeClockAdapter } from "@repo/core/modules/clock/adapters/clock/fake-clock.adapter";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import { describe, expect, it } from "vitest";

describe("ClockService", () => {
  it("answers the instant its port reads", () => {
    const clock = new FakeClockAdapter(new Date("2026-03-01T08:00:00Z"));
    const service = new ClockService(clock);

    clock.advance(1000);

    expect(service.now()).toEqual(new Date("2026-03-01T08:00:01Z"));
  });
});
