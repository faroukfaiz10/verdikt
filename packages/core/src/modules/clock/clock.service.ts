import { Inject, Injectable } from "@nestjs/common";
import {
  CLOCK_PORT,
  type ClockPort,
} from "@repo/core/modules/clock/adapters/clock/clock.port";

@Injectable()
export class ClockService {
  public constructor(@Inject(CLOCK_PORT) private readonly clock: ClockPort) {}

  public now(): Date {
    return this.clock.now();
  }
}
