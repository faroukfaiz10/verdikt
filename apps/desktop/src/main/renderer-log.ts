import type { Logger } from "@repo/logging/logger";
import type {
  WebContents,
  WebContentsConsoleMessageEventParams,
} from "electron";

export const RENDERER_MESSAGE_MAX_LENGTH = 2000;
export const RENDERER_MESSAGE_BURST = 20;
export const RENDERER_MESSAGE_WINDOW_MS = 10_000;
const ERR_ABORTED = -3;

type ConsoleMessage = Pick<
  WebContentsConsoleMessageEventParams,
  "level" | "message" | "lineNumber" | "sourceId"
>;

const LEVELS = {
  debug: "debug",
  info: "info",
  warning: "warn",
  error: "error",
} as const satisfies Record<ConsoleMessage["level"], keyof Logger>;

export type RendererLogOptions = {
  logger: Logger;
  verbose: boolean;
  now: () => number;
};

class RendererConsole {
  private windowStart = Number.NEGATIVE_INFINITY;
  private count = 0;
  private dropped = 0;

  public constructor(private readonly options: RendererLogOptions) {}

  public write({ level, message, lineNumber, sourceId }: ConsoleMessage): void {
    const { logger, verbose, now } = this.options;
    if (!verbose && level !== "warning" && level !== "error") {
      return;
    }
    const time = now();
    if (time - this.windowStart >= RENDERER_MESSAGE_WINDOW_MS) {
      if (this.dropped > 0) {
        logger.warn("renderer messages dropped", { dropped: this.dropped });
      }
      this.windowStart = time;
      this.count = 0;
      this.dropped = 0;
    }
    if (this.count >= RENDERER_MESSAGE_BURST) {
      this.dropped += 1;
      return;
    }
    this.count += 1;
    logger[LEVELS[level]](message.slice(0, RENDERER_MESSAGE_MAX_LENGTH), {
      source: sourceId,
      line: lineNumber,
    });
  }
}

export function captureRendererLogs(
  contents: WebContents,
  options: RendererLogOptions,
): void {
  const { logger } = options;
  const rendererConsole = new RendererConsole(options);
  contents.on("console-message", (details) => rendererConsole.write(details));
  contents.on("render-process-gone", (_event, { reason, exitCode }) => {
    logger.error("renderer process gone", { reason, exitCode });
  });
  contents.on("preload-error", (_event, preloadPath, error) => {
    logger.error("preload script failed", { preloadPath, err: error });
  });
  contents.on("unresponsive", () => logger.warn("renderer unresponsive"));
  contents.on("responsive", () => logger.info("renderer responsive again"));
  contents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, url, isMainFrame) => {
      if (errorCode === ERR_ABORTED) {
        return;
      }
      logger.error("page failed to load", {
        errorCode,
        errorDescription,
        url,
        isMainFrame,
      });
    },
  );
}
