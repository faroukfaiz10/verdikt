import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import { CreateTaskCommand } from "@repo/core/modules/task/commands/create-task/create-task.command";
import { MoveTaskCommand } from "@repo/core/modules/task/commands/move-task/move-task.command";
import {
  TASK_DB,
  type TaskDb,
} from "@repo/core/modules/task/database/task.tables";
import { ListTasksQuery } from "@repo/core/modules/task/queries/list-tasks/list-tasks.query";
import {
  bootTaskCreation,
  firstSessionOf,
  type TaskCreationBed,
} from "@repo/core/test-utils/task-creation-testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

describe("MoveTaskCommandHandler", () => {
  let bed: TaskCreationBed;

  afterEach(async () => {
    await bed.module.close();
  });

  async function unpinned(): Promise<string[]> {
    const { tasks } = await bed.queries.execute(new ListTasksQuery());
    return tasks.filter((task) => !task.pinned).map((task) => task.id);
  }

  async function positions(): Promise<Record<string, number>> {
    const rows = await bed.module
      .get<symbol, TaskDb>(TASK_DB)
      .selectFrom("task")
      .select(["id", "position"])
      .execute();
    return Object.fromEntries(rows.map((row) => [row.id, row.position]));
  }

  describe("over the made-up tasks of VERDIKT_FAKE_TASKS", () => {
    beforeEach(async () => {
      bed = await bootTaskCreation({ env: { VERDIKT_FAKE_TASKS: "6" } });
    });

    it("moves a task to the end of its section", async () => {
      const [first, ...others] = await unpinned();
      if (first === undefined) throw new Error("no task");
      await bed.commands.execute(
        new MoveTaskCommand({ taskId: first, beforeTaskId: null }),
      );
      await expect(unpinned()).resolves.toEqual([...others, first]);
    });

    it("moves a task before another of its section", async () => {
      const [first, second, third, ...others] = await unpinned();
      if (first === undefined || second === undefined || third === undefined)
        throw new Error("no task");
      await bed.commands.execute(
        new MoveTaskCommand({ taskId: third, beforeTaskId: first }),
      );
      await expect(unpinned()).resolves.toEqual([
        third,
        first,
        second,
        ...others,
      ]);
    });

    it("refuses a move into the other section, and keeps the order", async () => {
      const { tasks } = await bed.queries.execute(new ListTasksQuery());
      const pinned = tasks.find((task) => task.pinned);
      const other = tasks.find((task) => !task.pinned);
      if (pinned === undefined || other === undefined)
        throw new Error("no task");
      await expect(
        bed.commands.execute(
          new MoveTaskCommand({ taskId: other.id, beforeTaskId: pinned.id }),
        ),
      ).rejects.toBeInstanceOf(ArgumentInvalidException);
      await expect(bed.queries.execute(new ListTasksQuery())).resolves.toEqual({
        tasks,
      });
    });

    it("refuses a task the catalog does not know", async () => {
      await expect(
        bed.commands.execute(
          new MoveTaskCommand({
            taskId: "00000000-0000-4000-8000-0000000000ff",
            beforeTaskId: null,
          }),
        ),
      ).rejects.toBeInstanceOf(ArgumentInvalidException);
    });
  });

  describe("over the task table", () => {
    const IDS = [
      "0190a3c2-7b1e-7c00-8000-000000000001",
      "0190a3c2-7b1e-7c00-8000-000000000002",
      "0190a3c2-7b1e-7c00-8000-000000000003",
    ];

    beforeEach(async () => {
      bed = await bootTaskCreation();
      const repo = await bed.addRepo({ root: "/code/platform" });
      for (const id of IDS) {
        await bed.commands.execute(
          new CreateTaskCommand({
            id,
            prompt: id,
            repoId: repo.id,
            session: firstSessionOf(id),
          }),
        );
      }
    });

    it("writes the place of the moved task alone", async () => {
      const [first, second, third] = IDS;
      const before = await positions();

      await bed.commands.execute(
        new MoveTaskCommand({
          taskId: first ?? "",
          beforeTaskId: second ?? "",
        }),
      );

      const after = await positions();
      expect(after[second ?? ""]).toBe(before[second ?? ""]);
      expect(after[third ?? ""]).toBe(before[third ?? ""]);
      expect(after[first ?? ""]).toBe(-1.5);
      const { tasks } = await bed.queries.execute(new ListTasksQuery());
      expect(tasks.map((task) => task.id)).toEqual([third, first, second]);
    });

    it("refuses a task the table does not have", async () => {
      await expect(
        bed.commands.execute(
          new MoveTaskCommand({
            taskId: "0190a3c2-7b1e-7c00-8000-0000000000ff",
            beforeTaskId: null,
          }),
        ),
      ).rejects.toBeInstanceOf(ArgumentInvalidException);
    });
  });
});
