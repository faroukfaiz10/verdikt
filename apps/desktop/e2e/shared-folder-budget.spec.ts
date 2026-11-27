import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import {
  type ElectronApplication,
  expect,
  type Page,
  test,
} from "@playwright/test";

import { boardColumns, memberTask, openBoard } from "./board-screen.js";
import { sessionScreen } from "./comments-screen.js";
import { cleanCreatedTasks, createTask } from "./created-task.js";
import { fakeClaude } from "./fake-claude.js";
import { TIMING_TAG, withApp } from "./launch-app.js";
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
import { leaveSettings, OWNER, syncStatus } from "./sync-screen.js";

const MEMBER = { email: "sam@northwind.dev", password: "member-password-1" };
const TITLE = "Shard the token store";
const PLAN = ["# The plan", "", "We shard the store by key.", ""].join("\n");
const NEW_PLAN = ["# The plan", "", "We shard the store by tenant.", ""].join(
  "\n",
);
const ASK = "Check the plan against the code";
const SHARED_ROOT = join(".verdikt", "shared");
const LONG_TASKS = "__sharedFolderLongTasks";
const IDLE_MS = 30_000;
const QUIET_MS = 2000;
const TWO_APPS_IDLE_A_WHILE = 300_000;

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

async function watchLongTasks(page: Page): Promise<void> {
  await page.evaluate((record) => {
    const entries: PerformanceEntry[] = [];
    Reflect.set(window, record, entries);
    new PerformanceObserver((list) => {
      entries.push(...list.getEntries());
    }).observe({ type: "longtask" });
  }, LONG_TASKS);
}

async function watchLongTasksOnceSessionShown(page: Page): Promise<void> {
  await expect(sessionScreen(page)).toBeAttached();
  await watchLongTasks(page);
}

function longTasksSeen(page: Page): Promise<number> {
  return page.evaluate(
    (record) => (Reflect.get(window, record) as PerformanceEntry[]).length,
    LONG_TASKS,
  );
}

function sharedPlanIn(worktree: string): string | null {
  const root = join(worktree, SHARED_ROOT);
  const plan = readdirSync(root, { recursive: true, encoding: "utf8" }).find(
    (path) => path.endsWith("plan.md") && statSync(join(root, path)).isFile(),
  );
  return plan === undefined ? null : readFileSync(join(root, plan), "utf8");
}

async function settled(server: RealServer): Promise<void> {
  let heard = -1;
  while (heard !== server.requestsSince(0)) {
    heard = server.requestsSince(0);
    await sleep(QUIET_MS);
  }
}

test(
  "a rewrite of a colleague's shared document reaches my copy with no long task in the window, and nothing asks the server at rest",
  { tag: TIMING_TAG },
  async () => {
    test.setTimeout(TWO_APPS_IDLE_A_WHILE);
    await withRealServer(async (server) => {
      const ownerToken = await server.createOwner(OWNER);
      await server.accept(await server.createInvitation(ownerToken), MEMBER);

      await withApp(test.info().outputPath("sam", "user-data"), async (sam) => {
        const samPage = await openApp(sam, "light");
        const shared = await createTask(sam, samPage, TITLE);
        writeTaskDocument(shared.taskFolder, "plan.md", PLAN);
        await connectAs(sam, samPage, server, MEMBER);

        await withApp(
          test.info().outputPath("me", "user-data"),
          async (me) => {
            const page = await openApp(me, "light");
            await createTask(me, page, "Throttle the tokens");
            await connectAs(me, page, server, OWNER);
            await openBoard(page);
            await boardColumns(page)
              .nth(1)
              .getByRole("link")
              .filter({ hasText: TITLE })
              .click();
            await memberTask(page)
              .getByRole("link", { name: "Start a session" })
              .click();
            const started = claudeStarts().length;
            await submitSession(page, ASK);
            const { cwd: worktree } = await nextClaudeStart(started);
            await expect.poll(() => sharedPlanIn(worktree)).toBe(PLAN);
            await watchLongTasksOnceSessionShown(page);

            await comeToTheFront(samPage);
            writeTaskDocument(shared.taskFolder, "plan.md", NEW_PLAN);

            await expect
              .poll(() => sharedPlanIn(worktree), { timeout: 30_000 })
              .toBe(NEW_PLAN);
            expect(await longTasksSeen(page)).toBe(0);

            await settled(server);
            const mark = server.mark();
            await sleep(IDLE_MS);
            expect(server.requestsSince(mark)).toBe(0);
          },
          { env: fakeClaude() },
        );
      });
    });
  },
);
