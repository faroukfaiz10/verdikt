import { EventEmitter } from "node:events";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { reloadAfterCrash } from "./renderer-recovery.js";

const CRASH_RELOADS_MAX = 3;
const CRASH_RELOAD_WINDOW_MS = 60_000;

describe("reloadAfterCrash", () => {
  let contents: EventEmitter & {
    reload: ReturnType<typeof vi.fn<() => void>>;
    isDestroyed: () => boolean;
  };
  let logger: {
    warn: ReturnType<typeof vi.fn<(message: string, fields?: object) => void>>;
    error: ReturnType<typeof vi.fn<(message: string, fields?: object) => void>>;
  };
  let clock: number;
  let destroyed: boolean;

  function gone(reason: string): void {
    contents.emit("render-process-gone", {}, { reason, exitCode: 1 });
  }

  beforeEach(() => {
    clock = 1_000_000;
    destroyed = false;
    contents = Object.assign(new EventEmitter(), {
      reload: vi.fn<() => void>(),
      isDestroyed: () => destroyed,
    });
    logger = { warn: vi.fn(), error: vi.fn() };
    reloadAfterCrash(contents, { logger, now: () => clock });
  });

  it.each(["crashed", "killed", "oom", "abnormal-exit"])(
    "reloads a renderer gone for %s",
    (reason) => {
      gone(reason);

      expect(contents.reload).toHaveBeenCalledOnce();
      expect(logger.warn).toHaveBeenCalledWith(
        "reloading the crashed renderer",
        { reason },
      );
    },
  );

  it("leaves a renderer that exited cleanly, or whose contents are destroyed", () => {
    gone("clean-exit");
    destroyed = true;
    gone("crashed");

    expect(contents.reload).not.toHaveBeenCalled();
  });

  it("reloads at most 3 times a minute, then logs an error and leaves it", () => {
    for (let crash = 0; crash < CRASH_RELOADS_MAX; crash += 1) {
      gone("crashed");
      clock += CRASH_RELOAD_WINDOW_MS / CRASH_RELOADS_MAX - 1;
    }

    gone("crashed");

    expect(contents.reload).toHaveBeenCalledTimes(CRASH_RELOADS_MAX);
    expect(logger.error).toHaveBeenCalledWith(
      "renderer keeps crashing, left as it is",
      { reason: "crashed", reloads: CRASH_RELOADS_MAX },
    );
  });

  it("reloads again once the first reload of the minute is a minute old", () => {
    for (let crash = 0; crash < CRASH_RELOADS_MAX; crash += 1) {
      gone("crashed");
    }
    clock += CRASH_RELOAD_WINDOW_MS - 1;
    gone("crashed");
    expect(contents.reload).toHaveBeenCalledTimes(CRASH_RELOADS_MAX);

    clock += 1;
    gone("crashed");

    expect(contents.reload).toHaveBeenCalledTimes(CRASH_RELOADS_MAX + 1);
  });
});
