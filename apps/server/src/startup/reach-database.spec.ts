import { describe, expect, it } from "vitest";

import { reachDatabase } from "~/startup/reach-database";

function probeFailing(times: number): () => Promise<void> {
  let failures = 0;
  return async () => {
    if (failures < times) {
      failures += 1;
      throw new Error("connect ECONNREFUSED");
    }
  };
}

describe("reachDatabase", () => {
  it("returns at once when the database answers", async () => {
    const waits: number[] = [];

    await reachDatabase({
      probe: probeFailing(0),
      onRetry: () => {},
      wait: async (ms) => {
        waits.push(ms);
      },
      signal: new AbortController().signal,
    });

    expect(waits).toEqual([]);
  });

  it("tries again after a wait that doubles from one second up to thirty", async () => {
    const waits: number[] = [];
    const retries: number[] = [];

    await reachDatabase({
      probe: probeFailing(7),
      onRetry: (_error, retryInMs) => retries.push(retryInMs),
      wait: async (ms) => {
        waits.push(ms);
      },
      signal: new AbortController().signal,
    });

    const expected = [1000, 2000, 4000, 8000, 16_000, 30_000, 30_000];
    expect(waits).toEqual(expected);
    expect(retries).toEqual(expected);
  });

  it("stops trying once the server shuts down", async () => {
    const shutdown = new AbortController();
    let attempts = 0;

    const reaching = reachDatabase({
      probe: async () => {
        attempts += 1;
        throw new Error("connect ECONNREFUSED");
      },
      onRetry: () => {},
      wait: async () => {
        shutdown.abort();
      },
      signal: shutdown.signal,
    });

    await expect(reaching).rejects.toThrow("connect ECONNREFUSED");
    expect(attempts).toBe(1);
  });
});
