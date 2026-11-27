import { expect, type Locator, type Page, test } from "@playwright/test";

import { openDocument } from "./comments-screen.js";
import { cleanCreatedTasks, createTask } from "./created-task.js";
import { withApp } from "./launch-app.js";
import {
  commentComposer,
  commentThread,
  selectionBubble,
  selectPassage,
  writeTaskDocument,
} from "./reader-screen.js";
import { connectTo, useRealPostgres, withRealServer } from "./real-server.js";
import { comeToTheFront, openApp, openOrganization } from "./server-screen.js";
import { openSessionView } from "./session-screen.js";
import {
  leaveSettings,
  OWNER,
  rowsOf,
  serverRow,
  syncStatus,
} from "./sync-screen.js";

const WINDOW = { width: 1440, height: 900 };
const TITLE = "Read the plan";
const PLAN = ["# The plan", "", "We throttle every token by key.", ""].join(
  "\n",
);
const QUOTE = "throttle every token";
const BODY = "Which key do we throttle by?";
const CREATES_A_TASK = 120_000;

useRealPostgres();

test.afterEach(() => {
  cleanCreatedTasks();
});

async function commentThePlan(page: Page, shown: Locator): Promise<void> {
  await selectPassage(page, {
    scope: shown.locator("[data-block]").filter({ hasText: "We throttle" }),
    from: "throttle",
    to: "token",
  });
  await selectionBubble(page).click();
  const composer = commentComposer(page);
  await expect(
    composer.getByRole("textbox", { name: "Comment" }),
  ).toBeFocused();
  await page.keyboard.type(BODY);
  await page.keyboard.press("Meta+Enter");
  await expect(composer).toBeHidden();
}

test("a comment written while the server is down shows at once, waits on this Mac, and goes up on Retry once the server is back", async () => {
  test.setTimeout(CREATES_A_TASK);
  await withRealServer(async (server) => {
    await server.createOwner(OWNER);

    await withApp(test.info().outputPath("user-data"), async (app) => {
      const page = await openApp(app, "light");
      await page.setViewportSize(WINDOW);
      const created = await createTask(app, page, TITLE);
      writeTaskDocument(created.taskFolder, "plan.md", PLAN);
      await openOrganization(app, page);
      await connectTo(page, server, OWNER);
      await expect(
        page.getByLabel("Organization", { exact: true }),
      ).toBeVisible();
      await leaveSettings(page);
      await expect(syncStatus(page)).toHaveText("Synced");

      await server.stop();
      await comeToTheFront(page);
      await expect(syncStatus(page)).toHaveText("Offline");
      await openSessionView(page, created, TITLE);
      const shown = await openDocument(page, "plan.md");
      await commentThePlan(page, shown);

      await expect(commentThread(page, QUOTE)).toContainText(BODY);
      await expect(syncStatus(page)).toHaveText("Offline");
      await openOrganization(app, page);
      await expect(serverRow(page)).toContainText(
        "2 changes wait on this Mac and go up when it answers",
      );
      expect(
        JSON.stringify(rowsOf(await server.dump(), "comment")),
      ).not.toContain(BODY);

      await server.restart();
      await serverRow(page).getByRole("button", { name: "Retry" }).click();
      await expect(serverRow(page)).not.toContainText("Unreachable");
      await expect(serverRow(page)).not.toContainText("wait on this Mac");
      await leaveSettings(page);
      await expect(syncStatus(page)).toHaveText("Synced");
      await expect
        .poll(async () =>
          rowsOf(await server.dump(), "comment").map((row) => row.body),
        )
        .toEqual([BODY]);
    });
  });
});
