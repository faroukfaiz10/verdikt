import type { ClockPort } from "@repo/core/modules/clock/adapters/clock/clock.port";

export class SystemClockAdapter implements ClockPort {
  public now(): Date {
    return new Date();
  }
}
