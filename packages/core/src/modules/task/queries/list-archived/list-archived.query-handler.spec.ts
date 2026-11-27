import { SessionService } from "@repo/core/modules/session/session.service";
import { CreateTaskCommand } from "@repo/core/modules/task/commands/create-task/create-task.command";
import { ListArchivedQuery } from "@repo/core/modules/task/queries/list-archived/list-archived.query";
import {
  archiveSession,
  archiveTask,
} from "@repo/core/test-utils/archive-testing";
import {
  bootTaskCreation,
  firstSessionIdOf,
  firstSessionOf,
  type TaskCreationBed,
} from "@repo/core/test-utils/task-creation-testing";
import { afterEach, describe, expect, it } from "vitest";

const ROOT = "/code/platform";
const LIVE = "0190a3c2-7b1e-7c00-8000-000000000001";
const OLDER = "0190a3c2-7b1e-7c00-8000-000000000002";
const NEWER = "0190a3c2-7b1e-7c00-8000-000000000003";
const SECOND_OF_LIVE = "0190a3c2-7b1e-7c00-9000-0000000000a1";
const SECOND_OF_NEWER = "0190a3c2-7b1e-7c00-9000-0000000000a3";
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

describe("ListArchivedQueryHandler", () => {
  let bed: TaskCreationBed;

  afterEach(async () => {
    await bed.module.close();
  });

  async function createTask(id: string, prompt: string): Promise<void> {
    const repo = await bed.addRepo({ root: ROOT });
    await bed.commands.execute(
      new CreateTaskCommand({
        id,
        prompt,
        repoId: repo.id,
        session: firstSessionOf(id),
      }),
    );
  }

  async function addSession(session: {
    id: string;
    taskId: string;
    prompt: string;
  }): Promise<void> {
    await bed.module.get(SessionService).create({
      ...session,
      model: "opus",
      effort: "high",
      permissionMode: "own",
      fastMode: false,
    });
  }

  async function archiveTaskNow(taskId: string): Promise<Date> {
    const at = bed.clock.now();
    await archiveTask(bed.module, { taskId, at });
    bed.clock.advance(MINUTE_MS);
    return at;
  }

  async function archiveSessionNow(sessionId: string): Promise<Date> {
    const at = bed.clock.now();
    await archiveSession(bed.module, { sessionId, at });
    bed.clock.advance(MINUTE_MS);
    return at;
  }

  describe("when the tasks are stored", () => {
    it("lists the archived tasks and the archived sessions of live tasks, the latest archived first", async () => {
      bed = await bootTaskCreation();
      await createTask(LIVE, "Fix the login");
      await createTask(OLDER, "Export the rate card");
      await createTask(NEWER, "Rotate the webhook secret");
      await addSession({
        id: SECOND_OF_LIVE,
        taskId: LIVE,
        prompt: "Try a CSS-only toggle",
      });
      await addSession({
        id: SECOND_OF_NEWER,
        taskId: NEWER,
        prompt: "Benchmark against staging",
      });

      const olderAt = await archiveTaskNow(OLDER);
      await archiveSessionNow(firstSessionIdOf(OLDER));
      await archiveSessionNow(SECOND_OF_NEWER);
      const liveSessionAt = await archiveSessionNow(SECOND_OF_LIVE);
      const newerAt = await archiveTaskNow(NEWER);

      const { tasks, sessions } = await bed.queries.execute(
        new ListArchivedQuery(),
      );

      expect(tasks).toEqual([
        {
          id: NEWER,
          title: "Rotate the webhook secret",
          repoName: "platform",
          sessionCount: 2,
          documentCount: null,
          archivedAt: newerAt,
        },
        {
          id: OLDER,
          title: "Export the rate card",
          repoName: "platform",
          sessionCount: 1,
          documentCount: null,
          archivedAt: olderAt,
        },
      ]);
      expect(sessions).toEqual([
        {
          id: SECOND_OF_LIVE,
          title: "Try a CSS-only toggle",
          taskId: LIVE,
          taskTitle: "Fix the login",
          repoName: "platform",
          archivedAt: liveSessionAt,
        },
      ]);
    });

    it("lists nothing while nothing is archived", async () => {
      bed = await bootTaskCreation();
      await createTask(LIVE, "Fix the login");

      await expect(
        bed.queries.execute(new ListArchivedQuery()),
      ).resolves.toEqual({ tasks: [], sessions: [] });
    });
  });

  describe("when VERDIKT_FAKE_TASKS is set", () => {
    it("lists the archives of the mockup, dated from now, then no made-up task while there are few live ones", async () => {
      bed = await bootTaskCreation({ env: { VERDIKT_FAKE_TASKS: "4" } });
      const now = bed.clock.now().getTime();

      const { tasks, sessions } = await bed.queries.execute(
        new ListArchivedQuery(),
      );

      expect(
        tasks.map((task) => [
          task.title,
          task.repoName,
          task.sessionCount,
          task.documentCount,
          (now - task.archivedAt.getTime()) / DAY_MS,
        ]),
      ).toEqual([
        ["Rate card export", "platform", 2, 4, 3],
        ["Fix login redirect loop", "widget", 1, 3, 7],
        ["Docs search with Algolia", "docs", 3, 5, 14],
        ["Webhook signature rotation", "platform", 2, 3, 21],
        ["Widget onboarding tour", "widget", 1, 2, 30],
      ]);
      expect(
        sessions.map((session) => [
          session.title,
          session.taskTitle,
          session.repoName,
          (now - session.archivedAt.getTime()) / DAY_MS,
        ]),
      ).toEqual([
        [
          "Benchmark against staging",
          "Rate limiting on the public API",
          "platform",
          1,
        ],
        ["Try a CSS-only toggle", "Widget dark mode", "widget", 5],
      ]);
    });

    it("lists as many archived tasks as live ones, the mockup ones first, then older made-up ones", async () => {
      bed = await bootTaskCreation({ env: { VERDIKT_FAKE_TASKS: "5000" } });

      const { tasks } = await bed.queries.execute(new ListArchivedQuery());

      expect(tasks).toHaveLength(5000);
      expect(tasks[4]?.title).toBe("Widget onboarding tour");
      expect(tasks[5]?.title).toMatch(/\(archived 1\)$/);
      expect(tasks.at(-1)?.title).toMatch(/\(archived 4995\)$/);
      expect(
        tasks.every(
          (task, index) =>
            index === 0 ||
            task.archivedAt.getTime() <=
              (tasks[index - 1]?.archivedAt.getTime() ?? 0),
        ),
      ).toBe(true);
    });
  });
});
