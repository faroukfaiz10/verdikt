import { Global, Module } from "@nestjs/common";
import {
  CLOCK_PORT,
  type ClockPort,
} from "@repo/core/modules/clock/adapters/clock/clock.port";
import { FakeClockAdapter } from "@repo/core/modules/clock/adapters/clock/fake-clock.adapter";
import { SystemClockAdapter } from "@repo/core/modules/clock/adapters/clock/system-clock.adapter";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import { CoreConfigService } from "@repo/core/modules/config/config.service";

function createClockAdapter(config: CoreConfigService): ClockPort {
  return config.getAdapterMode() === "fake"
    ? new FakeClockAdapter()
    : new SystemClockAdapter();
}

@Global()
@Module({
  providers: [
    {
      provide: CLOCK_PORT,
      useFactory: createClockAdapter,
      inject: [CoreConfigService],
    },
    ClockService,
  ],
  exports: [ClockService],
})
export class CoreClockModule {}
