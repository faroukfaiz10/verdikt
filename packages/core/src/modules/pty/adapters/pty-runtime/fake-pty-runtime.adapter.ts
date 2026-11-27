import type { MessagePortEnd } from "@repo/core/libs/process/message-port";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import type { PtyProcessLinkPort } from "@repo/core/modules/pty/adapters/pty-runtime/pty-process-link.port";
import type {
  PtyRuntimePort,
  PtyRuntimeSpawnInput,
  SpawnedPty,
} from "@repo/core/modules/pty/adapters/pty-runtime/pty-runtime.port";
import type { PtyScreenPort } from "@repo/core/modules/pty/adapters/pty-screen/pty-screen.port";
import type { PtyPort } from "@repo/core/modules/pty/adapters/pty/pty.port";
import { PtyRunnerService } from "@repo/core/modules/pty/services/pty-runner/pty-runner.service";

export class FakePtyRuntimeAdapter
  implements PtyRuntimePort, PtyProcessLinkPort
{
  private readonly runner: PtyRunnerService;

  public constructor(
    ptys: PtyPort,
    screens: PtyScreenPort,
    logger: Pick<LoggerPort, "warn">,
  ) {
    this.runner = new PtyRunnerService(ptys, screens, logger);
  }

  public connect(channel: MessagePortEnd): void {
    channel.close();
  }

  public spawn(input: PtyRuntimeSpawnInput): Promise<SpawnedPty> {
    return new Promise((resolve) => {
      resolve(this.runner.run(input));
    });
  }
}
