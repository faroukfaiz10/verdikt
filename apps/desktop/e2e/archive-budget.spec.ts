import { existsSync, rmSync } from "node:fs";

import { expect, type Locator, type Page, test } from "@playwright/test";
import { alive, hardKill } from "@repo/host/test/process-probe";

import { prepareTestHome } from "../../../scripts/test-env/isolated-env.mts";
import { cleanCreatedTasks, createTask } from "./created-task.js";
import { fakeClaude } from "./fake-claude.js";
import { installSlowGit, type SlowGit } from "./git-repo.js";
import { hostCalls, watchHostCalls } from "./host-calls.js";
import { type TestHome, TIMING_TAG, withApp } from "./launch-app.js";

const TITLE = "Fix the login";
const SLOW_GIT_SECONDS = 6;
const CUT_SHORT_SECONDS = 60;
const ARCHIVES_A_TASK = 120_000;
const AT_ONCE = { timeout: 1000 };

let home: TestHome | null = null;
let shim: SlowGit | null = null;

test.afterEach(() => {
  if (shim !== null) {
    hardKill(shim.pids());
    shim = null;
  }
  cleanCreatedTasks();
  if (home !== null) {
    rmSync(home.home, { recursive: true, force: true });
    home = null;
  }
});

function slowGitEnv(
  subcommand: string,
  { armed = true, seconds = SLOW_GIT_SECONDS } = {},
): { env: Record<string, string>; git: SlowGit } {
  const slowGit = installSlowGit(
    test.info().outputPath(),
    seconds,
    subcommand,
    { armed },
  );
  shim = slowGit;
  const env = fakeClaude();
  return {
    env: { ...env, PATH: `${slowGit.bin}:${env.PATH ?? ""}` },
    git: slowGit,
  };
}

async function inFlight(page: Page, procedure: string): Promise<boolean> {
  const calls = (await hostCalls(page)).filter(
    (call) => call.procedure === procedure,
  );
  return calls.length > 0 && calls.every((call) => call.answeredAt === null);
}

function taskRow(page: Page, title: string): Locator {
  return page
    .getByRole("tree", { name: "Tasks" })
    .getByRole("treeitem", { level: 1, name: title, exact: true });
}

function archiveDialog(page: Page, title: string): Locator {
  return page.getByRole("dialog", { name: `Archive task “${title}”?` });
}

function toast(page: Page, text: string): Locator {
  return page.locator("[data-sonner-toast]").filter({ hasText: text });
}

async function openFromRow(page: Page, title: string): Promise<Locator> {
  await taskRow(page, title).click({ button: "right" });
  await page
    .getByRole("menu")
    .getByRole("menuitem", { name: "Archive" })
    .click();
  return archiveDialog(page, title);
}

async function archiveFromRow(page: Page, title: string): Promise<void> {
  const dialog = await openFromRow(page, title);
  await dialog.getByRole("button", { name: /^Archive/u }).click();
  await expect(dialog).toHaveCount(0);
}

test(
  "the archive dialog opens and confirms without waiting on a slow git status",
  { tag: TIMING_TAG },
  async () => {
    test.setTimeout(ARCHIVES_A_TASK);
    const slow = slowGitEnv("status", { armed: false });
    await withApp(
      test.info().outputPath("user-data"),
      async (app) => {
        const page = await watchHostCalls(app);
        await createTask(app, page, TITLE);
        slow.git.arm();

        const dialog = await openFromRow(page, TITLE);

        await expect(dialog).toBeVisible(AT_ONCE);
        await expect(
          dialog.getByRole("button", { name: /^Archive/u }),
        ).toBeEnabled(AT_ONCE);
        await expect.poll(() => slow.git.started()).toBe(true);
        expect(await inFlight(page, "task.uncommitted")).toBe(true);
        await dialog.getByRole("button", { name: /^Archive/u }).click();
        await expect(taskRow(page, TITLE)).toHaveCount(0, AT_ONCE);
      },
      { env: slow.env },
    );
  },
);

test(
  "an archived task leaves the sidebar and says so before the host answers",
  { tag: TIMING_TAG },
  async () => {
    test.setTimeout(ARCHIVES_A_TASK);
    await withApp(test.info().outputPath("user-data"), async (app) => {
      const page = await watchHostCalls(app, { hold: ["task.archive"] });
      await createTask(app, page, TITLE);

      await archiveFromRow(page, TITLE);

      await expect(taskRow(page, TITLE)).toHaveCount(0, AT_ONCE);
      await expect(toast(page, "Task archived")).toBeVisible(AT_ONCE);
      const archive = (await hostCalls(page)).find(
        (call) => call.procedure === "task.archive",
      );
      expect(archive?.answeredAt).toBeNull();
    });
  },
);

test(
  "an archived task leaves the sidebar while git still removes its worktree",
  { tag: TIMING_TAG },
  async () => {
    test.setTimeout(ARCHIVES_A_TASK);
    const slow = slowGitEnv("remove");
    await withApp(
      test.info().outputPath("user-data"),
      async (app) => {
        const page = await app.firstWindow();
        const created = await createTask(app, page, TITLE);

        await archiveFromRow(page, TITLE);

        await expect(taskRow(page, TITLE)).toHaveCount(0, AT_ONCE);
        await expect.poll(() => slow.git.started()).toBe(true);
        expect(existsSync(created.worktree)).toBe(true);
        await expect
          .poll(() => existsSync(created.worktree), { timeout: 30_000 })
          .toBe(false);
        expect(slow.git.finished()).toBe(true);
      },
      { env: slow.env },
    );
  },
);

test(
  "a worktree removal cut short by quitting is finished at the next launch, the task still archived",
  { tag: TIMING_TAG },
  async () => {
    test.setTimeout(ARCHIVES_A_TASK);
    const userData = test.info().outputPath("user-data");
    const testHome = prepareTestHome();
    home = testHome;
    const slow = slowGitEnv("remove", { seconds: CUT_SHORT_SECONDS });

    const created = await withApp(
      userData,
      async (app) => {
        const page = await app.firstWindow();
        const task = await createTask(app, page, TITLE);
        await archiveFromRow(page, TITLE);
        await expect(taskRow(page, TITLE)).toHaveCount(0);
        await expect.poll(() => slow.git.started()).toBe(true);
        return task;
      },
      { env: slow.env, home: testHome },
    );
    hardKill(slow.git.pids());
    await expect.poll(() => alive(slow.git.pids())).toEqual([]);
    expect(slow.git.finished()).toBe(false);
    expect(existsSync(created.worktree)).toBe(true);

    await withApp(
      userData,
      async (app) => {
        const page = await app.firstWindow();

        await expect
          .poll(() => existsSync(created.worktree), { timeout: 30_000 })
          .toBe(false);
        await expect(taskRow(page, TITLE)).toHaveCount(0);
        await page
          .getByRole("navigation", { name: "Main" })
          .getByRole("link", { name: "Archived" })
          .click();
        await expect(
          page
            .getByRole("list", { name: "Archived" })
            .getByRole("listitem")
            .filter({ hasText: TITLE }),
        ).toHaveCount(1);
      },
      { env: fakeClaude(), home: testHome },
    );
  },
);
