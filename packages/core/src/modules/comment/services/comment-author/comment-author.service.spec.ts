import { ACCOUNT_NAME_PORT } from "@repo/core/modules/comment/adapters/account-name/account-name.port";
import { FakeAccountNameAdapter } from "@repo/core/modules/comment/adapters/account-name/fake-account-name.adapter";
import { CommentAuthorService } from "@repo/core/modules/comment/services/comment-author/comment-author.service";
import { bootComments } from "@repo/core/test-utils/comment-testing";
import type { TaskCreationBed } from "@repo/core/test-utils/task-creation-testing";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("CommentAuthorService", () => {
  const opened: TaskCreationBed[] = [];

  afterEach(async () => {
    await Promise.all(opened.splice(0).map((bed) => bed.module.close()));
  });

  async function authorsNamed(name: string | null) {
    const names = new FakeAccountNameAdapter(name);
    const read = vi.spyOn(names, "read");
    const bed = await bootComments({
      overrides: [{ provide: ACCOUNT_NAME_PORT, useValue: names }],
    });
    opened.push(bed);
    return {
      authors: bed.module.get(CommentAuthorService),
      read,
      now: bed.clock.now(),
    };
  }

  it("reads the account name once and keeps the same author", async () => {
    const { authors, read, now } = await authorsNamed("Alex Martin");

    const [first, second] = await Promise.all([
      authors.current(now),
      authors.current(now),
    ]);
    const third = await authors.current(now);

    expect(first.name).toBe("Alex Martin");
    expect([second, third]).toEqual([first, first]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("calls the author You when the account has no name", async () => {
    const { authors, now } = await authorsNamed(null);

    await expect(authors.current(now)).resolves.toMatchObject({ name: "You" });
  });

  it("reads the account name again after a failed read", async () => {
    const { authors, read, now } = await authorsNamed("Alex Martin");
    read.mockRejectedValueOnce(new Error("id failed"));

    await expect(authors.current(now)).rejects.toThrow("id failed");
    await expect(authors.current(now)).resolves.toMatchObject({
      name: "Alex Martin",
    });
    expect(read).toHaveBeenCalledTimes(2);
  });
});
