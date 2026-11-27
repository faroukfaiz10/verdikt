import type { ProcessTree } from "@repo/core/libs/process/process-tree";
import type {
  WatchdogLink,
  WatchdogPort,
} from "@repo/core/modules/process/adapters/watchdog/watchdog.port";

export class FakeWatchdogAdapter implements WatchdogPort {
  public starts = 0;
  public failure: string | null = null;
  public lastTrees: ProcessTree[] | null = null;
  private onExit: (() => void) | null = null;

  public start(onExit: () => void): WatchdogLink {
    if (this.failure !== null) {
      throw new Error(this.failure);
    }
    this.starts += 1;
    this.onExit = onExit;
    return {
      send: (trees) => {
        this.lastTrees = trees;
      },
    };
  }

  public forgetTrees(): void {
    this.lastTrees = null;
  }

  public die(): void {
    this.onExit?.();
  }
}
