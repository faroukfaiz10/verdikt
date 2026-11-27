import { setTimeout as delay } from "node:timers/promises";

const FIRST_RETRY_MS = 1000;
const LAST_RETRY_MS = 30_000;

export interface ReachDatabaseOptions {
  probe: () => Promise<unknown>;
  onRetry: (error: unknown, retryInMs: number) => void;
  wait?: (ms: number, signal: AbortSignal) => Promise<void>;
  signal: AbortSignal;
}

async function pause(ms: number, signal: AbortSignal): Promise<void> {
  await delay(ms, undefined, { signal, ref: false }).catch(() => {});
}

export async function reachDatabase({
  probe,
  onRetry,
  wait = pause,
  signal,
}: ReachDatabaseOptions): Promise<void> {
  let retryInMs = FIRST_RETRY_MS;
  for (;;) {
    try {
      await probe();
      return;
    } catch (error) {
      onRetry(error, retryInMs);
      await wait(retryInMs, signal);
      if (signal.aborted) {
        throw error;
      }
      retryInMs = Math.min(retryInMs * 2, LAST_RETRY_MS);
    }
  }
}
