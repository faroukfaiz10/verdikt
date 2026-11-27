import {
  type ElectronApplication,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";
import { alive, hardKill, reportedArgv } from "@repo/host/test/process-probe";

import {
  cleanCreatedTasks,
  type CreatedTask,
  createTask,
} from "./created-task.js";
import { fakeClaudeState } from "./fake-claude.js";
import { withApp } from "./launch-app.js";
import {
  claudeStarts,
  openSessionView,
  sessionOffBar,
  sessionRow,
} from "./session-screen.js";

const TITLE = "Implement the middleware";
const SESSION_OFF = /This session is off\. Its conversation is kept\./u;
const RESTORES_A_SESSION = 120_000;

const leftovers: number[] = [];

test.afterEach(() => {
  hardKill(leftovers.splice(0));
  cleanCreatedTasks();
});

function taskRow(page: Page): Locator {
  return page
    .getByRole("tree", { name: "Tasks" })
    .getByRole("treeitem", { level: 1, name: TITLE, exact: true });
}

function toast(page: Page, text: string): Locator {
  return page.locator("[data-sonner-toast]").filter({ hasText: text });
}

async function archivedSession(
  app: ElectronApplication,
  page: Page,
): Promise<CreatedTask> {
  const created = await createTask(app, page, TITLE);
  await openSessionView(page, created, TITLE);
  await expect.poll(() => reportedArgv(fakeClaudeState()).length).toBe(1);
  const pids = reportedArgv(fakeClaudeState()).map(({ pid }) => pid);
  leftovers.push(...pids);

  await sessionRow(page, TITLE).click({ button: "right" });
  await page
    .getByRole("menu")
    .getByRole("menuitem", { name: "Archive session" })
    .click();
  await expect(sessionRow(page, TITLE)).toHaveCount(0);
  await expect.poll(() => alive(pids)).toEqual([]);
  return created;
}

async function expectRestored(
  page: Page,
  { taskId, sessionId }: CreatedTask,
  startsBefore: number,
): Promise<void> {
  await expect(page).toHaveURL(
    new RegExp(`/tasks/${taskId}/sessions/${sessionId}$`, "u"),
  );
  await expect(taskRow(page)).toHaveAttribute("aria-expanded", "true");
  await expect(sessionRow(page, TITLE)).toHaveCount(1);
  await expect(sessionRow(page, TITLE)).toBeVisible();
  await expect(toast(page, "Session restored")).toContainText(
    `${TITLE} · back under ${TITLE}`,
  );
  await expect(sessionOffBar(page, SESSION_OFF)).toBeVisible();
  expect(claudeStarts()).toHaveLength(startsBefore);
}

test("Restore on an archived session puts it back under its task, unfolds the task, opens the session off, and starts no claude", async () => {
  test.setTimeout(RESTORES_A_SESSION);
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const page = await app.firstWindow();
    const created = await archivedSession(app, page);
    const startsBefore = claudeStarts().length;
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Archived" })
      .click();
    const row = page
      .getByRole("list", { name: "Archived" })
      .getByRole("listitem")
      .filter({ hasText: `in ${TITLE}` });
    await taskRow(page).locator("[data-chevron]").click();
    await expect(taskRow(page)).toHaveAttribute("aria-expanded", "false");

    await row.getByRole("button", { name: "Restore" }).click();

    await expectRestored(page, created, startsBefore);
    await expect(row).toHaveCount(0);
  });
});

test("Undo on the Session archived toast puts the session back, off", async () => {
  test.setTimeout(RESTORES_A_SESSION);
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const page = await app.firstWindow();
    const created = await archivedSession(app, page);
    const startsBefore = claudeStarts().length;

    await toast(page, "Session archived")
      .getByRole("button", { name: "Undo" })
      .click();

    await expectRestored(page, created, startsBefore);
  });
});
