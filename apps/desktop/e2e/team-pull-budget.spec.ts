import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

import {
  installHostClientProbe,
  teamCardsSeen,
  watchTeamBoard,
} from "./host-client-probe.js";
import { TIMING_TAG, withApp } from "./launch-app.js";
import {
  connectTo,
  type RealServer,
  useRealPostgres,
  withRealServer,
} from "./real-server.js";
import { openApp, openOrganization } from "./server-screen.js";
import { leaveSettings, OWNER, syncStatus } from "./sync-screen.js";

const MEMBER = { email: "sam@northwind.dev", password: "member-password-1" };
const ROWS = 5000;
const PER_PUSH = 100;
const SAM_MAC = randomUUID();
const LONG_TASKS = "__teamPullLongTasks";
const PULLS_FIVE_THOUSAND = 240_000;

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

async function samPushesTasks(
  server: RealServer,
  token: string,
): Promise<void> {
  const now = new Date().toISOString();
  for (let first = 0; first < ROWS; first += PER_PUSH) {
    const mutations = Array.from({ length: PER_PUSH }, (_, offset) => ({
      id: first + offset + 1,
      name: "task.save",
      args: {
        id: randomUUID(),
        visibility: "organization",
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        title: `Their task ${String(first + offset + 1)}`,
        repoName: "verdikt",
        branch: null,
        position: first + offset + 1,
        state: "on",
        pinned: false,
        archivedAt: null,
        archivedDocuments: null,
      },
    }));
    await server.pushAs(token, SAM_MAC, mutations);
  }
}

test(
  "a pull of 5000 rows of another member reaches the board stream and leaves the window with no long task",
  { tag: TIMING_TAG },
  async () => {
    test.setTimeout(PULLS_FIVE_THOUSAND);
    await withRealServer(async (server) => {
      const ownerToken = await server.createOwner(OWNER);
      const samToken = await server.accept(
        await server.createInvitation(ownerToken),
        MEMBER,
      );

      await withApp(test.info().outputPath("owner-data"), async (app) => {
        const page = await openApp(app, "light");
        await installHostClientProbe(page, test.info().outputPath("probe"));
        await openOrganization(app, page);
        await connectTo(page, server, OWNER);
        await leaveSettings(page);
        await expect(syncStatus(page)).toHaveText("Synced");
        await watchTeamBoard(page);
        await watchLongTasks(page);

        await samPushesTasks(server, samToken);

        await expect
          .poll(() => teamCardsSeen(page), { timeout: PULLS_FIVE_THOUSAND / 2 })
          .toBe(ROWS);
        expect(await longTasksSeen(page)).toBe(0);
      });
    });
  },
);
