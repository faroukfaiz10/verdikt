import type { Logger } from "@repo/logging/logger";

const CRASH_RELOADS_MAX = 3;
const CRASH_RELOAD_WINDOW_MS = 60_000;

export type CrashableContents = {
  on(
    event: "render-process-gone",
    listener: (event: unknown, details: { reason: string }) => void,
  ): unknown;
  isDestroyed(): boolean;
  reload(): void;
};

export type RendererRecoveryOptions = {
  logger: Pick<Logger, "warn" | "error">;
  now: () => number;
};

export function reloadAfterCrash(
  contents: CrashableContents,
  { logger, now }: RendererRecoveryOptions,
): void {
  const reloads: number[] = [];
  contents.on("render-process-gone", (_event, { reason }) => {
    if (reason === "clean-exit" || contents.isDestroyed()) {
      return;
    }
    const time = now();
    while ((reloads[0] ?? time) <= time - CRASH_RELOAD_WINDOW_MS) {
      reloads.shift();
    }
    if (reloads.length >= CRASH_RELOADS_MAX) {
      logger.error("renderer keeps crashing, left as it is", {
        reason,
        reloads: reloads.length,
      });
      return;
    }
    reloads.push(time);
    logger.warn("reloading the crashed renderer", { reason });
    contents.reload();
  });
}
