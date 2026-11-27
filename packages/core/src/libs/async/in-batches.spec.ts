import { inBatches } from "@repo/core/libs/async/in-batches";
import { describe, expect, it } from "vitest";

describe("inBatches", () => {
  it("maps every item in order, never more at once than the batch size", async () => {
    let running = 0;
    let most = 0;

    const doubled = await inBatches([1, 2, 3, 4, 5], {
      size: 2,
      map: async (item) => {
        running += 1;
        most = Math.max(most, running);
        await Promise.resolve();
        running -= 1;
        return item * 2;
      },
    });

    expect(doubled).toEqual([2, 4, 6, 8, 10]);
    expect(most).toBe(2);
  });

  it("maps nothing for no item", async () => {
    await expect(
      inBatches([], { size: 16, map: () => Promise.resolve(1) }),
    ).resolves.toEqual([]);
  });

  it("starts no batch once its signal is aborted, and gives back what it mapped", async () => {
    const controller = new AbortController();

    const mapped = await inBatches([1, 2, 3, 4, 5], {
      size: 2,
      signal: controller.signal,
      map: (item) => {
        if (item === 2) {
          controller.abort();
        }
        return Promise.resolve(item * 2);
      },
    });

    expect(mapped).toEqual([2, 4]);
  });
});
