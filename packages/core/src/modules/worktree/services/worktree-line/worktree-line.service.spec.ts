import { WorktreeLineService } from "@repo/core/modules/worktree/services/worktree-line/worktree-line.service";
import { describe, expect, it } from "vitest";

describe("WorktreeLineService", () => {
  it("runs the work of one key one after the other, in the order it came", async () => {
    const line = new WorktreeLineService();
    const first = Promise.withResolvers<string>();
    const order: string[] = [];

    const one = line.run("/w/platform", async () => {
      order.push("one starts");
      const value = await first.promise;
      order.push("one ends");
      return value;
    });
    const two = line.run("/w/platform", () => {
      order.push("two starts");
      return Promise.resolve("two");
    });
    await Promise.resolve();
    expect(order).toEqual(["one starts"]);
    first.resolve("one");

    await expect(Promise.all([one, two])).resolves.toEqual(["one", "two"]);
    expect(order).toEqual(["one starts", "one ends", "two starts"]);
  });

  it("runs the work of another key at once", async () => {
    const line = new WorktreeLineService();
    const held = Promise.withResolvers<undefined>();
    void line.run("/w/platform", () => held.promise);

    await expect(
      line.run("/w/website", () => Promise.resolve("free")),
    ).resolves.toBe("free");
    held.resolve(undefined);
  });

  it("goes on after a work that failed, and gives the failure to its caller alone", async () => {
    const line = new WorktreeLineService();

    const failed = line.run("/w/platform", () =>
      Promise.reject(new Error("git broke")),
    );
    const next = line.run("/w/platform", () => Promise.resolve("next"));

    await expect(failed).rejects.toThrow("git broke");
    await expect(next).resolves.toBe("next");
  });
});
