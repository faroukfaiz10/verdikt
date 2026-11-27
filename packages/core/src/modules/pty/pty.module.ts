import { Global, Module } from "@nestjs/common";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { ChannelPtyRuntimeAdapter } from "@repo/core/modules/pty/adapters/pty-runtime/channel-pty-runtime.adapter";
import { FakePtyRuntimeAdapter } from "@repo/core/modules/pty/adapters/pty-runtime/fake-pty-runtime.adapter";
import {
  PTY_PROCESS_LINK,
  type PtyProcessLinkPort,
} from "@repo/core/modules/pty/adapters/pty-runtime/pty-process-link.port";
import {
  PTY_RUNTIME_PORT,
  type PtyRuntimePort,
} from "@repo/core/modules/pty/adapters/pty-runtime/pty-runtime.port";
import { FakePtyScreenAdapter } from "@repo/core/modules/pty/adapters/pty-screen/fake-pty-screen.adapter";
import { FakePtyAdapter } from "@repo/core/modules/pty/adapters/pty/fake-pty.adapter";
import { PtyService } from "@repo/core/modules/pty/pty.service";

function createPtyRuntimeAdapter(
  config: CoreConfigService,
  logger: LoggingService,
): PtyRuntimePort & PtyProcessLinkPort {
  return config.getAdapterMode() === "fake"
    ? new FakePtyRuntimeAdapter(
        new FakePtyAdapter(),
        new FakePtyScreenAdapter(),
        logger,
      )
    : new ChannelPtyRuntimeAdapter(logger);
}

@Global()
@Module({
  providers: [
    {
      provide: PTY_RUNTIME_PORT,
      useFactory: createPtyRuntimeAdapter,
      inject: [CoreConfigService, LoggingService],
    },
    { provide: PTY_PROCESS_LINK, useExisting: PTY_RUNTIME_PORT },
    PtyService,
  ],
  exports: [PtyService],
})
export class CorePtyModule {}
