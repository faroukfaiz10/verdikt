import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import type { Task } from "@repo/core/modules/task/adapters/task-catalog/task-catalog.port";
import { TaskOrderDomainService } from "@repo/core/modules/task/domain/services/task-order/task-order.domain-service";
import { describe, expect, it } from "vitest";

function task(id: string, pinned: boolean): Task {
  return { id, title: id, pinned, sessions: [], state: "on" };
}

const TASKS: readonly Task[] = [
  task("p1", true),
  task("p2", true),
  task("t1", false),
  task("t2", false),
  task("t3", false),
];

function placed(id: string, position: number) {
  return { id, pinned: false, position };
}

function ids(tasks: readonly Task[]): string[] {
  return tasks.map(({ id }) => id);
}

describe("TaskOrderDomainService", () => {
  const taskOrder = new TaskOrderDomainService();

  it("puts a task before another of its section", () => {
    expect(
      ids(taskOrder.move(TASKS, { taskId: "t3", beforeTaskId: "t1" })),
    ).toEqual(["p1", "p2", "t3", "t1", "t2"]);
  });

  it("puts a task at the end of its section when nothing comes after it", () => {
    expect(
      ids(taskOrder.move(TASKS, { taskId: "p1", beforeTaskId: null })),
    ).toEqual(["p2", "p1", "t1", "t2", "t3"]);
    expect(
      ids(taskOrder.move(TASKS, { taskId: "t1", beforeTaskId: null })),
    ).toEqual(["p1", "p2", "t2", "t3", "t1"]);
  });

  it("leaves the order as it is when a task moves before itself", () => {
    expect(
      ids(taskOrder.move(TASKS, { taskId: "t2", beforeTaskId: "t2" })),
    ).toEqual(ids(TASKS));
  });

  it("refuses a task it is not given, moved or before", () => {
    expect(() =>
      taskOrder.move(TASKS, { taskId: "unknown", beforeTaskId: null }),
    ).toThrow(ArgumentInvalidException);
    expect(() =>
      taskOrder.move(TASKS, { taskId: "t1", beforeTaskId: "unknown" }),
    ).toThrow(ArgumentInvalidException);
  });

  it("refuses to move a task into the other section", () => {
    expect(() =>
      taskOrder.move(TASKS, { taskId: "t1", beforeTaskId: "p1" }),
    ).toThrow(ArgumentInvalidException);
  });

  it("leaves the order it is given untouched", () => {
    const tasks = [...TASKS];

    taskOrder.move(tasks, { taskId: "t3", beforeTaskId: "t1" });

    expect(tasks).toEqual(TASKS);
  });

  describe("positions", () => {
    const PLACED = [placed("a", 0), placed("b", 1), placed("c", 2)];

    it("puts a new task above the highest one, or at zero in an empty list", () => {
      expect(taskOrder.top(PLACED)).toBe(-1);
      expect(taskOrder.top([placed("x", -4.5), placed("y", 3)])).toBe(-5.5);
      expect(taskOrder.top([])).toBe(0);
    });

    it("writes only the moved task, halfway between its new neighbours", () => {
      expect(
        taskOrder.positions(PLACED, { taskId: "c", beforeTaskId: "b" }),
      ).toEqual(new Map([["c", 0.5]]));
    });

    it("writes only the moved task at either end of the list", () => {
      expect(
        taskOrder.positions(PLACED, { taskId: "c", beforeTaskId: "a" }),
      ).toEqual(new Map([["c", -1]]));
      expect(
        taskOrder.positions(PLACED, { taskId: "a", beforeTaskId: null }),
      ).toEqual(new Map([["a", 3]]));
    });

    it("reads the order from the places, not from the order it is given", () => {
      expect(
        taskOrder.positions([placed("c", 2), placed("a", 0), placed("b", 1)], {
          taskId: "a",
          beforeTaskId: "c",
        }),
      ).toEqual(new Map([["a", 1.5]]));
    });

    it("writes nothing when the task stays where it is, or is alone", () => {
      expect(
        taskOrder.positions(PLACED, { taskId: "b", beforeTaskId: "c" }),
      ).toEqual(new Map());
      expect(
        taskOrder.positions([placed("a", 7)], {
          taskId: "a",
          beforeTaskId: null,
        }),
      ).toEqual(new Map());
    });

    it("numbers the whole list again when no number is left between two neighbours", () => {
      const crowded = [
        placed("a", 1),
        placed("b", 1 + Number.EPSILON),
        placed("c", 5),
      ];

      expect(
        taskOrder.positions(crowded, { taskId: "c", beforeTaskId: "b" }),
      ).toEqual(
        new Map([
          ["a", 0],
          ["c", 1],
          ["b", 2],
        ]),
      );
    });

    it("places a task between the nearest tasks of its section, past a task of the other section between them", () => {
      const mixed = [
        { id: "a", pinned: true, position: 1.5 },
        { id: "u", pinned: false, position: 1.8 },
        { id: "b", pinned: true, position: 2 },
        { id: "c", pinned: true, position: 3 },
      ];

      expect(
        taskOrder.positions(mixed, { taskId: "c", beforeTaskId: "b" }),
      ).toEqual(new Map([["c", 1.75]]));
      expect(
        taskOrder.positions(mixed, { taskId: "a", beforeTaskId: null }),
      ).toEqual(new Map([["a", 4]]));
    });

    it("refuses a task it is not given", () => {
      expect(() =>
        taskOrder.positions(PLACED, { taskId: "x", beforeTaskId: null }),
      ).toThrow(ArgumentInvalidException);
    });
  });
});
