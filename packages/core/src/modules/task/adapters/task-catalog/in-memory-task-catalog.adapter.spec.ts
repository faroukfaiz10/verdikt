import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import { InMemoryTaskCatalogAdapter } from "@repo/core/modules/task/adapters/task-catalog/in-memory-task-catalog.adapter";
import type { Task } from "@repo/core/modules/task/adapters/task-catalog/task-catalog.port";
import { describe, expect, it } from "vitest";

const NOW = new Date("2026-11-22T12:00:00.000Z");
const DAY_MS = 86_400_000;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function titles(tasks: readonly Task[]): string[] {
  return tasks.map((task) => task.title);
}

function section(tasks: readonly Task[], pinned: boolean): Task[] {
  return tasks.filter((task) => task.pinned === pinned);
}

describe("InMemoryTaskCatalogAdapter", () => {
  it("makes the same tasks every time for the same count", async () => {
    await expect(
      new InMemoryTaskCatalogAdapter(60, NOW).list(),
    ).resolves.toEqual(await new InMemoryTaskCatalogAdapter(60, NOW).list());
  });

  it("makes as many tasks as it is asked for, each with ids of its own", async () => {
    const tasks = await new InMemoryTaskCatalogAdapter(5000, NOW).list();
    const ids = tasks.flatMap((task) => [
      task.id,
      ...task.sessions.map((session) => session.id),
    ]);

    expect(tasks).toHaveLength(5000);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => UUID.test(id))).toBe(true);
    expect(new Set(titles(tasks)).size).toBe(5000);
    await expect(
      new InMemoryTaskCatalogAdapter(0, NOW).list(),
    ).resolves.toEqual([]);
  });

  it("pins the first, third and tenth tasks of the mockup", async () => {
    const tasks = await new InMemoryTaskCatalogAdapter(60, NOW).list();

    expect(titles(section(tasks, true))).toEqual([
      "Rate limiting on the public API",
      "Widget dark mode",
      "Embed snippet loads twice on SPA pages",
    ]);
    expect(section(tasks, false)).toHaveLength(57);
  });

  it("lists the sessions of a task from the most recent, with the statuses of the mockup", async () => {
    const [first, second] = await new InMemoryTaskCatalogAdapter(2, NOW).list();

    expect(first?.sessions).toEqual([
      expect.objectContaining({
        title: "Implement the middleware",
        status: "working",
      }),
      expect.objectContaining({
        title: "Rate limit options",
        status: "unread",
      }),
      expect.objectContaining({
        title: "Explore the current flow",
        status: "idle",
      }),
    ]);
    expect(second?.sessions.map((session) => session.status)).toEqual([
      "needs-input",
      "idle",
    ]);
  });

  it("lists every session of the catalog on, active at one fixed time", async () => {
    const [first] = await new InMemoryTaskCatalogAdapter(1, NOW).list();

    expect(
      first?.sessions.map(({ state, lastActiveAt }) => ({
        state,
        lastActiveAt,
      })),
    ).toEqual(
      Array.from({ length: 3 }, () => ({
        state: "on",
        lastActiveAt: new Date("2026-11-01T09:00:00.000Z"),
      })),
    );
  });

  it("gives a task past the mockup's list a title and idle sessions drawn from its place", async () => {
    const tasks = await new InMemoryTaskCatalogAdapter(62, NOW).list();

    expect(tasks[60]?.title).toBe("Rate limiting on the public API (2)");
    expect(tasks[61]?.sessions.map((session) => session.status)).toEqual([
      "idle",
      "idle",
    ]);
  });

  it("hands out copies, so a caller cannot change what it keeps", async () => {
    const catalog = new InMemoryTaskCatalogAdapter(3, NOW);
    const [first] = await catalog.list();
    if (first === undefined) throw new Error("no task");

    first.title = "Changed";
    first.sessions.length = 0;

    const [kept] = await catalog.list();
    expect(kept?.title).toBe("Rate limiting on the public API");
    expect(kept?.sessions).toHaveLength(3);
  });

  describe("rename", () => {
    it("keeps the title it is given, in the same place", async () => {
      const catalog = new InMemoryTaskCatalogAdapter(3, NOW);
      const before = await catalog.list();
      const second = before[1];
      if (second === undefined) throw new Error("no task");

      await catalog.rename(second.id, "Widget theme");

      const after = await catalog.list();
      expect(after[1]?.title).toBe("Widget theme");
      expect(titles(after).filter((title) => title !== "Widget theme")).toEqual(
        titles(before).filter((title) => title !== second.title),
      );
    });

    it("refuses a task it does not know", async () => {
      const catalog = new InMemoryTaskCatalogAdapter(3, NOW);

      await expect(
        catalog.rename("00000000-0000-4000-8000-0000000000ff", "Widget theme"),
      ).rejects.toBeInstanceOf(ArgumentInvalidException);
    });
  });

  describe("retitle", () => {
    it("takes the short title while the task still has the title it is told of, and keeps it otherwise", async () => {
      const catalog = new InMemoryTaskCatalogAdapter(3, NOW);
      const [first, second] = await catalog.list();
      if (first === undefined || second === undefined) {
        throw new Error("no task");
      }

      await catalog.retitle(first.id, { from: first.title, to: "Short" });
      await catalog.retitle(second.id, { from: "Not its title", to: "Short" });

      const after = await catalog.list();
      expect(after[0]?.title).toBe("Short");
      expect(after[1]?.title).toBe(second.title);
    });

    it("cuts the short title like a task's own title, and keeps the title for a blank one", async () => {
      const catalog = new InMemoryTaskCatalogAdapter(3, NOW);
      const [first, second] = await catalog.list();
      if (first === undefined || second === undefined) {
        throw new Error("no task");
      }

      await catalog.retitle(first.id, {
        from: first.title,
        to: `\n  ${"y".repeat(130)}\nA second line`,
      });
      await catalog.retitle(second.id, { from: second.title, to: "  \n " });

      const after = await catalog.list();
      expect(after[0]?.title).toBe("y".repeat(120));
      expect(after[1]?.title).toBe(second.title);
    });

    it("refuses a task it does not know", async () => {
      const catalog = new InMemoryTaskCatalogAdapter(3, NOW);

      await expect(
        catalog.retitle("00000000-0000-4000-8000-0000000000ff", {
          from: "A",
          to: "B",
        }),
      ).rejects.toBeInstanceOf(ArgumentInvalidException);
    });
  });

  describe("turn", () => {
    it("holds every task on, and keeps the state it is given for one of them", async () => {
      const catalog = new InMemoryTaskCatalogAdapter(3, NOW);
      const before = await catalog.list();
      expect(before.map((task) => task.state)).toEqual(["on", "on", "on"]);
      const second = before[1];
      if (second === undefined) throw new Error("no task");

      await catalog.turn(second.id, "off");

      expect((await catalog.list()).map((task) => task.state)).toEqual([
        "on",
        "off",
        "on",
      ]);
    });

    it("refuses a task it does not know", async () => {
      const catalog = new InMemoryTaskCatalogAdapter(3, NOW);

      await expect(
        catalog.turn("00000000-0000-4000-8000-0000000000ff", "off"),
      ).rejects.toBeInstanceOf(ArgumentInvalidException);
    });
  });

  describe("saveOrder", () => {
    it("keeps the order it is given", async () => {
      const catalog = new InMemoryTaskCatalogAdapter(4, NOW);
      const order = (await catalog.list()).map((task) => task.id).toReversed();

      await catalog.saveOrder(order);

      expect((await catalog.list()).map((task) => task.id)).toEqual(order);
    });

    it("refuses an order that leaves out a task, names one twice or names one it does not know", async () => {
      const catalog = new InMemoryTaskCatalogAdapter(3, NOW);
      const before = await catalog.list();
      const [first, second, third] = before.map((task) => task.id);
      if (first === undefined || second === undefined || third === undefined)
        throw new Error("no task");
      const unknown = "00000000-0000-4000-8000-0000000000ff";

      const orders = [
        [first, second],
        [first, second, second],
        [first, second, unknown],
        [first, second, third, unknown],
      ];

      await Promise.all(
        orders.map((order) =>
          expect(catalog.saveOrder(order)).rejects.toBeInstanceOf(
            ArgumentInvalidException,
          ),
        ),
      );
      await expect(catalog.list()).resolves.toEqual(before);
    });
  });
});

describe("InMemoryTaskCatalogAdapter.archived", () => {
  it("lists the archived tasks of the mockup first, dated from now, then made-up ones up to the count, older and older", async () => {
    const { tasks } = await new InMemoryTaskCatalogAdapter(7, NOW).archived();

    expect(tasks.slice(0, 5)).toEqual([
      {
        id: expect.stringMatching(UUID),
        title: "Rate card export",
        repoName: "platform",
        sessionCount: 2,
        documentCount: 4,
        archivedAt: new Date(NOW.getTime() - 3 * DAY_MS),
      },
      expect.objectContaining({
        title: "Fix login redirect loop",
        repoName: "widget",
        sessionCount: 1,
        documentCount: 3,
        archivedAt: new Date(NOW.getTime() - 7 * DAY_MS),
      }),
      expect.objectContaining({
        title: "Docs search with Algolia",
        repoName: "docs",
        sessionCount: 3,
        documentCount: 5,
      }),
      expect.objectContaining({
        title: "Webhook signature rotation",
        repoName: "platform",
      }),
      expect.objectContaining({
        title: "Widget onboarding tour",
        archivedAt: new Date(NOW.getTime() - 30 * DAY_MS),
      }),
    ]);
    expect(tasks.slice(5)).toEqual([
      {
        id: expect.stringMatching(UUID),
        title: "Rate limiting on the public API (archived 1)",
        repoName: "platform",
        sessionCount: 1,
        documentCount: 0,
        archivedAt: new Date(NOW.getTime() - 31 * DAY_MS),
      },
      {
        id: expect.stringMatching(UUID),
        title: "Fix the double charge on billing webhooks (archived 2)",
        repoName: "widget",
        sessionCount: 2,
        documentCount: 1,
        archivedAt: new Date(NOW.getTime() - 32 * DAY_MS),
      },
    ]);
  });

  it("keeps the five archived tasks of the mockup when it is asked for fewer, and gives each archive an id of its own", async () => {
    const catalog = new InMemoryTaskCatalogAdapter(5000, NOW);
    const live = await catalog.list();
    const { tasks, sessions } = await catalog.archived();
    const ids = [
      ...live.map((task) => task.id),
      ...live.flatMap((task) => task.sessions.map((session) => session.id)),
      ...tasks.map((task) => task.id),
      ...sessions.map((session) => session.id),
    ];

    expect(tasks).toHaveLength(5000);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => UUID.test(id))).toBe(true);
    await expect(
      new InMemoryTaskCatalogAdapter(2, NOW).archived(),
    ).resolves.toHaveProperty("tasks.length", 5);
  });

  it("lists the two archived sessions of the mockup under their live tasks", async () => {
    const catalog = new InMemoryTaskCatalogAdapter(5, NOW);
    const live = await catalog.list();

    const { sessions } = await catalog.archived();

    expect(sessions).toEqual([
      {
        id: expect.stringMatching(UUID),
        title: "Benchmark against staging",
        taskId: live[0]?.id,
        taskTitle: "Rate limiting on the public API",
        repoName: "platform",
        archivedAt: new Date(NOW.getTime() - DAY_MS),
      },
      {
        id: expect.stringMatching(UUID),
        title: "Try a CSS-only toggle",
        taskId: live[2]?.id,
        taskTitle: "Widget dark mode",
        repoName: "widget",
        archivedAt: new Date(NOW.getTime() - 5 * DAY_MS),
      },
    ]);
    expect(live[2]?.title).toBe("Widget dark mode");
  });

  it("takes an archived task out of the list once, and refuses an id it does not know", async () => {
    const catalog = new InMemoryTaskCatalogAdapter(3, NOW);
    const [first, second, third] = await catalog.list();

    await expect(catalog.archive(second?.id ?? "")).resolves.toBe(true);
    await expect(catalog.archive(second?.id ?? "")).resolves.toBe(false);

    await expect(catalog.isArchived(second?.id ?? "")).resolves.toBe(true);
    await expect(catalog.isArchived(first?.id ?? "")).resolves.toBe(false);
    expect((await catalog.list()).map((task) => task.id)).toEqual([
      first?.id,
      third?.id,
    ]);
    await expect(catalog.archive("unknown")).rejects.toBeInstanceOf(
      ArgumentInvalidException,
    );
  });
});
