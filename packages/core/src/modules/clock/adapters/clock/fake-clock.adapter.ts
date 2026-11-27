import type { ClockPort } from "@repo/core/modules/clock/adapters/clock/clock.port";

export const FAKE_CLOCK_START = new Date("2026-01-01T00:00:00.000Z");

export class FakeClockAdapter implements ClockPort {
  #current: number;

  public constructor(start: Date = FAKE_CLOCK_START) {
    this.#current = start.getTime();
  }

  public now(): Date {
    return new Date(this.#current);
  }

  public set(at: Date): void {
    this.#current = at.getTime();
  }

  public advance(ms: number): void {
    this.#current += ms;
  }
}
