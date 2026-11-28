import { setTimeout as delay } from "node:timers/promises";

import { Injectable } from "@nestjs/common";
import { LoggingService } from "@repo/core/modules/logging/logging.service";

const FIRST_RETRY_MS = 1000;
const LAST_RETRY_MS = 30_000;

export interface DatabaseReachOptions {
  probe: () => Promise<unknown>;
  signal: AbortSignal;
  wait?: (ms: number, signal: AbortSignal) => Promise<void>;
}

async function pause(ms: number, signal: AbortSignal): Promise<void> {
  await delay(ms, undefined, { signal, ref: false }).catch(() => {});
}

@Injectable()
export class DatabaseReachService {
  public constructor(private readonly logger: LoggingService) {}

  public async reach({
    probe,
    signal,
    wait = pause,
  }: DatabaseReachOptions): Promise<void> {
    let retryInMs = FIRST_RETRY_MS;
    for (;;) {
      try {
        await probe();
        return;
      } catch (error) {
        this.logger.warn("the database cannot be reached yet", {
          err: error,
          retryInMs,
        });
        await wait(retryInMs, signal);
        if (signal.aborted) {
          throw error;
        }
        retryInMs = Math.min(retryInMs * 2, LAST_RETRY_MS);
      }
    }
  }
}
