import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import { beforeEach, describe, expect, it } from "vitest";

import { DatabaseReachService } from "~/startup/database-reach.service";

function probeFailing(times: number): () => Promise<void> {
  let failures = 0;
  return async () => {
    if (failures < times) {
      failures += 1;
      throw new Error("connect ECONNREFUSED");
    }
  };
}

describe("DatabaseReachService", () => {
  let logger: FakeLoggerAdapter;
  let databaseReach: DatabaseReachService;

  beforeEach(() => {
    logger = new FakeLoggerAdapter();
    databaseReach = new DatabaseReachService(new LoggingService(logger));
  });

  it("returns at once when the database answers", async () => {
    const waits: number[] = [];

    await databaseReach.reach({
      probe: probeFailing(0),
      wait: async (ms) => {
        waits.push(ms);
      },
      signal: new AbortController().signal,
    });

    expect(waits).toEqual([]);
  });

  it("tries again after a wait that doubles from one second up to thirty", async () => {
    const waits: number[] = [];

    await databaseReach.reach({
      probe: probeFailing(7),
      wait: async (ms) => {
        waits.push(ms);
      },
      signal: new AbortController().signal,
    });

    const expected = [1000, 2000, 4000, 8000, 16_000, 30_000, 30_000];
    expect(waits).toEqual(expected);
    expect(
      logger.entries
        .filter((entry) => entry.level === "warn")
        .map((entry) => entry.fields?.retryInMs),
    ).toEqual(expected);
  });

  it("stops trying once the server shuts down", async () => {
    const shutdown = new AbortController();
    let attempts = 0;

    const reaching = databaseReach.reach({
      probe: async () => {
        attempts += 1;
        throw new Error("connect ECONNREFUSED");
      },
      wait: async () => {
        shutdown.abort();
      },
      signal: shutdown.signal,
    });

    await expect(reaching).rejects.toThrow("connect ECONNREFUSED");
    expect(attempts).toBe(1);
  });
});
