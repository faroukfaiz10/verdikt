import { Inject, Injectable } from "@nestjs/common";
import type { ProcessTree } from "@repo/core/libs/process/process-tree";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import {
  WATCHDOG_PORT,
  type WatchdogLink,
  type WatchdogPort,
} from "@repo/core/modules/process/adapters/watchdog/watchdog.port";

export interface EnsureWatchdogOptions {
  trees: () => ProcessTree[];
  restartMs: number;
}

@Injectable()
export class ProcessWatchdogService {
  private link: WatchdogLink | null = null;
  private restart: NodeJS.Timeout | null = null;
  private stopped = false;

  public constructor(
    @Inject(WATCHDOG_PORT) private readonly port: WatchdogPort,
    private readonly logger: LoggingService,
  ) {}

  public ensureRunning(options: EnsureWatchdogOptions): void {
    if (this.link !== null || this.stopped) {
      return;
    }
    try {
      const link = this.port.start(() => {
        if (this.link === link) {
          this.handleExit(options);
        }
      });
      this.link = link;
      link.send(options.trees());
    } catch (error) {
      this.logger.error("process watchdog could not start", { err: error });
      this.handleExit(options);
    }
  }

  public send(trees: ProcessTree[]): void {
    this.link?.send(trees);
  }

  public stop(): void {
    this.stopped = true;
    if (this.restart !== null) {
      clearTimeout(this.restart);
      this.restart = null;
    }
  }

  private handleExit(options: EnsureWatchdogOptions): void {
    this.link = null;
    if (this.stopped || this.restart !== null) {
      return;
    }
    this.logger.warn("process watchdog stopped, restarting it");
    this.restart = setTimeout(() => {
      this.restart = null;
      this.ensureRunning(options);
    }, options.restartMs);
    this.restart.unref();
  }
}
