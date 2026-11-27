import { expect, type Page, test } from "@playwright/test";

import { TIMING_TAG, withApp } from "./launch-app.js";
import { connectTo, useRealPostgres, withRealServer } from "./real-server.js";
import { seedArchivedTasks } from "./seed-tasks.js";
import { openApp, openOrganization } from "./server-screen.js";
import { leaveSettings, OWNER, rowsOf, syncStatus } from "./sync-screen.js";

const TASKS = 1000;
const LONG_TASKS = "__uploadLongTasks";
const UPLOADS_A_THOUSAND = 240_000;

useRealPostgres();

async function watchLongTasks(page: Page): Promise<void> {
  await page.evaluate((record) => {
    const entries: PerformanceEntry[] = [];
    Reflect.set(window, record, entries);
    new PerformanceObserver((list) => {
      entries.push(...list.getEntries());
    }).observe({ type: "longtask" });
  }, LONG_TASKS);
}

function longTasksSeen(page: Page): Promise<number> {
  return page.evaluate(
    (record) => (Reflect.get(window, record) as PerformanceEntry[]).length,
    LONG_TASKS,
  );
}

test(
  "the first upload of 1000 tasks to a real server leaves the window with no long task",
  { tag: TIMING_TAG },
  async () => {
    test.setTimeout(UPLOADS_A_THOUSAND);
    await withRealServer(async (server) => {
      await server.createOwner(OWNER);
      const userData = test.info().outputPath("user-data");
      await withApp(userData, async (app) => {
        await openApp(app, "light");
      });
      seedArchivedTasks(userData, {
        count: TASKS,
        titleOf: (index) => `Archived task ${String(index + 1)}`,
      });

      await withApp(userData, async (app) => {
        const page = await openApp(app, "light");
        await openOrganization(app, page);
        await watchLongTasks(page);
        await connectTo(page, server, OWNER);
        await expect(
          page.getByLabel("Organization", { exact: true }),
        ).toBeVisible();
        await leaveSettings(page);
        await expect(syncStatus(page)).toHaveText("Synced", {
          timeout: UPLOADS_A_THOUSAND / 2,
        });

        expect(await longTasksSeen(page)).toBe(0);
      });

      expect(rowsOf(await server.dump(), "task")).toHaveLength(TASKS);
    });
  },
);
