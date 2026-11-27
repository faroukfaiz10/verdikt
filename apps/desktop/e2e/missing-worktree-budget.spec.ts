import { expect, type Page, test } from "@playwright/test";
import { hardKill } from "@repo/host/test/process-probe";

import { cleanCreatedTasks, createTask } from "./created-task.js";
import { agentPids, fakeClaudeState } from "./fake-claude.js";
import { hostCalls, watchHostCalls } from "./host-calls.js";
import { TIMING_TAG, withApp } from "./launch-app.js";
import { openSessionView } from "./session-screen.js";

const TITLE = "Fix the login";
const HELD = "task.worktreePresence";
const WAITS_FOR_THE_END = /\.watch/u;
const OPENS_A_TASK = 120_000;

test.afterEach(() => {
  hardKill(agentPids(fakeClaudeState()));
  cleanCreatedTasks();
});

async function waitingCalls(page: Page): Promise<string[]> {
  return (await hostCalls(page))
    .filter(
      (call) =>
        call.answeredAt === null &&
        call.procedure !== HELD &&
        !WAITS_FOR_THE_END.test(call.procedure),
    )
    .map((call) => call.procedure);
}

async function heldPresenceReads(page: Page): Promise<number> {
  return (await hostCalls(page)).filter(
    (call) => call.procedure === HELD && call.answeredAt === null,
  ).length;
}

test(
  "a task and its session open without waiting for the read of the worktree's presence",
  { tag: TIMING_TAG },
  async () => {
    test.setTimeout(OPENS_A_TASK);
    await withApp(test.info().outputPath("user-data"), async (app) => {
      const page = await watchHostCalls(app, { hold: [HELD] });
      const created = await createTask(app, page, TITLE);

      await openSessionView(page, created, TITLE);

      await page
        .getByRole("tree", { name: "Tasks" })
        .getByRole("treeitem", { level: 1 })
        .filter({ hasText: TITLE })
        .click();
      await expect(page).toHaveURL(
        new RegExp(`/tasks/${created.taskId}$`, "u"),
      );
      const view = page.getByRole("main", { name: "Task" });
      await expect(
        view.getByRole("button", { name: "Turn off", exact: true }),
      ).toBeVisible();
      await expect(view).not.toContainText("Worktree missing");
      expect(await heldPresenceReads(page)).toBeGreaterThan(0);
      await expect.poll(() => waitingCalls(page)).toEqual([]);
    });
  },
);
