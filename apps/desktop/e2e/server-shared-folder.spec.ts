import { readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

import {
  type ElectronApplication,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";

import { boardColumns, memberTask, openBoard } from "./board-screen.js";
import { cleanCreatedTasks, createTask } from "./created-task.js";
import { fakeClaude } from "./fake-claude.js";
import { withApp } from "./launch-app.js";
import { submitSession } from "./new-task-screen.js";
import { writeTaskDocument } from "./reader-screen.js";
import {
  connectTo,
  type RealServer,
  useRealPostgres,
  withRealServer,
} from "./real-server.js";
import { comeToTheFront, openApp, openOrganization } from "./server-screen.js";
import { claudeStarts, nextClaudeStart } from "./session-screen.js";
import { leaveSettings, OWNER, rowsOf, syncStatus } from "./sync-screen.js";

const MEMBER = { email: "sam@northwind.dev", password: "member-password-1" };
const MY_TITLE = "Throttle the tokens";
const TITLE = "Shard the token store";
const PLAN = ["# The plan", "", "We shard the store by key.", ""].join("\n");
const NEW_PLAN = ["# The plan", "", "We shard the store by tenant.", ""].join(
  "\n",
);
const NOTES = ["# Notes", "", "Keys rotate weekly.", ""].join("\n");
const ASK = "Check the plan against the code";
const SHARED_ROOT = join(".verdikt", "shared");
const READ_ONLY = 0o444;
const TWO_APPS_IN_A_WHILE = 240_000;

useRealPostgres();

test.afterEach(() => {
  cleanCreatedTasks();
});

async function connectAs(
  app: ElectronApplication,
  page: Page,
  server: RealServer,
  account: { email: string; password: string },
): Promise<void> {
  await openOrganization(app, page);
  await connectTo(page, server, account);
  await leaveSettings(page);
  await expect(syncStatus(page)).toHaveText("Synced");
}

function byName(left: string, right: string): number {
  return left.localeCompare(right);
}

async function sharedOf(
  server: RealServer,
  taskId: string,
  names: readonly string[],
): Promise<void> {
  await expect
    .poll(async () =>
      rowsOf(await server.dump(), "document")
        .filter((row) => row.task_id === taskId)
        .map((row) => String(row.path).split("/").at(-1))
        .filter(
          (name): name is string => name !== undefined && names.includes(name),
        )
        .toSorted(byName),
    )
    .toEqual(names.toSorted(byName));
}

function filesUnder(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((path) => statSync(join(folder, path)).isFile())
    .toSorted(byName);
}

function copiesIn(worktree: string): Record<string, string> {
  const root = join(worktree, SHARED_ROOT);
  const copies: Record<string, string> = {};
  for (const path of filesUnder(root)) {
    if (path === ".gitignore") continue;
    const name = path.split("/").at(-1) ?? path;
    copies[name] = readFileSync(join(root, path), "utf8");
  }
  return copies;
}

function modesIn(worktree: string): number[] {
  const root = join(worktree, SHARED_ROOT);
  return filesUnder(root)
    .filter((path) => path !== ".gitignore")
    .map((path) => statSync(join(root, path)).mode & 0o777);
}

function taskRow(page: Page, title: string): Locator {
  return page
    .getByRole("tree", { name: "Tasks" })
    .getByRole("treeitem", { level: 1, name: title, exact: true });
}

async function expectOwnTaskUntouched(page: Page): Promise<void> {
  await taskRow(page, TITLE).click();
  const sessions = page.getByRole("region", { name: "Sessions" });
  await expect(sessions).toBeVisible();
  await expect(sessions).not.toContainText(ASK);
  await expect(
    page.getByRole("region", { name: /^Start from .+'s documents$/u }),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Start a session" })).toHaveCount(
    0,
  );
  await expect(sharedMarks(page)).toHaveCount(0);
}

function sharedMarks(page: Page): Locator {
  return page
    .getByRole("tree", { name: "Tasks" })
    .getByRole("img", { name: /^From .+'s documents, read only$/u });
}

test("on a real server, a session started from a colleague's documents gets read-only copies before the agent starts, follows their changes, and leaves no trace on the server", async () => {
  test.setTimeout(TWO_APPS_IN_A_WHILE);
  await withRealServer(async (server) => {
    const ownerToken = await server.createOwner(OWNER);
    await server.accept(await server.createInvitation(ownerToken), MEMBER);

    await withApp(test.info().outputPath("sam", "user-data"), async (sam) => {
      const samPage = await openApp(sam, "light");
      const shared = await createTask(sam, samPage, TITLE);
      writeTaskDocument(shared.taskFolder, "plan.md", PLAN);
      writeTaskDocument(shared.taskFolder, "notes.md", NOTES);
      await connectAs(sam, samPage, server, MEMBER);
      await sharedOf(server, shared.taskId, ["notes.md", "plan.md"]);

      await withApp(
        test.info().outputPath("me", "user-data"),
        async (me) => {
          const page = await openApp(me, "light");
          await createTask(me, page, MY_TITLE);
          await connectAs(me, page, server, OWNER);

          await openBoard(page);
          await boardColumns(page)
            .nth(1)
            .getByRole("link")
            .filter({ hasText: TITLE })
            .click();
          await expect(page).toHaveURL(
            new RegExp(`/board/tasks/${shared.taskId}$`, "u"),
          );
          await memberTask(page)
            .getByRole("link", { name: "Start a session" })
            .click();
          await expect(page).toHaveURL(
            new RegExp(`/board/tasks/${shared.taskId}/new-session$`, "u"),
          );
          await expect(page.getByText(/^3 documents in/u)).toBeVisible();

          const started = claudeStarts().length;
          const mine = await submitSession(page, ASK);
          const { cwd: worktree } = await nextClaudeStart(started);

          expect(
            readFileSync(join(worktree, SHARED_ROOT, ".gitignore"), "utf8"),
          ).not.toBe("");
          expect(copiesIn(worktree)).toEqual({
            "notes.md": NOTES,
            "plan.md": PLAN,
            "task.md": TITLE,
          });
          expect(modesIn(worktree)).toEqual([READ_ONLY, READ_ONLY, READ_ONLY]);
          await expect(sharedMarks(page)).toHaveCount(1);

          await comeToTheFront(samPage);
          writeTaskDocument(shared.taskFolder, "plan.md", NEW_PLAN);
          rmSync(join(shared.taskFolder, "notes.md"));
          await sharedOf(server, shared.taskId, ["plan.md"]);

          await expect
            .poll(() => copiesIn(worktree), { timeout: 30_000 })
            .toEqual({ "plan.md": NEW_PLAN, "task.md": TITLE });
          expect(modesIn(worktree)).toEqual([READ_ONLY, READ_ONLY]);

          const dump = JSON.stringify(await server.dump());
          expect(dump).not.toContain(".verdikt/shared");
          const myTask = JSON.stringify(
            Object.values(await server.dump())
              .flat()
              .filter((row) => Object.values(row).includes(mine.taskId)),
          );
          expect(myTask).not.toContain(shared.taskId);

          await expectOwnTaskUntouched(samPage);
        },
        { env: fakeClaude() },
      );
    });
  });
});
