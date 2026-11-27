import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { expect, type Locator, type Page, test } from "@playwright/test";

import { cleanCreatedTasks, createTask } from "./created-task.js";
import { dragFileOver } from "./file-drop.js";
import { withApp } from "./launch-app.js";
import {
  fakeClaude,
  outsideAnyRepo,
  removeScratch,
  scanBothThemes,
} from "./new-task-screen.js";
import {
  openAddFile,
  reader,
  taskDocumentList,
  taskDocumentRow,
  taskPanel,
  writeWorktreeFile,
} from "./reader-screen.js";

const WINDOW = { width: 1440, height: 900 };

const DROP_TITLE = "Drop to add to artifacts";

const DROP_DETAIL =
  "A .md or an .html. It stays where it is, and is listed here like the others.";

test.afterEach(() => {
  cleanCreatedTasks();
  removeScratch();
});

function dropHint(scope: Page | Locator): Locator {
  return scope.getByText(DROP_TITLE, { exact: true });
}

function toast(page: Page, text: string): Locator {
  return page.getByText(text, { exact: true });
}

async function dropOn(
  page: Page,
  { target, path }: { target: Locator; path: string },
): Promise<void> {
  const dragged = await dragFileOver(page, target, path);
  await expect(dropHint(page)).toBeVisible();
  await dragged.drop();
  await expect(dropHint(page)).toBeHidden();
}

test("a .md of the worktree dropped on the list is added where it is, and another kind or a file outside the task is refused", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await page.setViewportSize(WINDOW);
      const { worktree } = await createTask(app, page, "Rate limit");
      writeWorktreeFile(worktree, "docs/notes.md", "# Notes\n");
      writeWorktreeFile(worktree, "docs/shot.png", "png");
      const outside = outsideAnyRepo("notes.md");
      writeFileSync(outside, "# Elsewhere\n");
      const empty = taskPanel(page).getByText(/No documents yet/u);
      await expect(empty).toBeVisible();

      const dragged = await dragFileOver(
        page,
        empty,
        join(worktree, "docs/notes.md"),
      );
      await expect(dropHint(taskPanel(page))).toBeVisible();
      await expect(taskPanel(page).getByText(DROP_DETAIL)).toBeVisible();
      await scanBothThemes(page);
      await dragged.drop();

      await expect(
        toast(page, "docs/notes.md stays where it is"),
      ).toBeVisible();
      await expect(taskDocumentRow(page, "notes.md")).toContainText("docs");
      await expect(dropHint(page)).toBeHidden();

      await dropOn(page, {
        target: taskDocumentList(page),
        path: join(worktree, "docs/shot.png"),
      });
      await expect(
        toast(page, "Only .md and .html files can be artifacts"),
      ).toBeVisible();

      await dropOn(page, { target: taskDocumentList(page), path: outside });
      await expect(toast(page, "notes.md is not in this task")).toBeVisible();
      await expect(taskDocumentList(page).getByRole("listitem")).toHaveCount(1);
    },
    { env: fakeClaude() },
  );
});

test("a .md dropped on the list of the + popover, while a tab is open, is added too", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await page.setViewportSize(WINDOW);
      const { worktree, taskFolder } = await createTask(
        app,
        page,
        "Rate limit",
      );
      writeFileSync(join(taskFolder, "plan.md"), "# The plan\n");
      writeWorktreeFile(worktree, "docs/rate-limits.md", "# Rate limits\n");
      await taskDocumentRow(page, "plan.md").getByRole("link").click();
      await expect(reader(page, "plan.md")).toBeVisible();

      const popover = await openAddFile(page);
      const listed = popover.getByRole("list", { name: "Artifacts" });
      const dragged = await dragFileOver(
        page,
        listed,
        join(worktree, "docs/rate-limits.md"),
      );
      await expect(dropHint(popover)).toBeVisible();
      await dragged.drop();

      await expect(
        toast(page, "docs/rate-limits.md stays where it is"),
      ).toBeVisible();
      await expect(listed.getByRole("listitem")).toHaveCount(2);
    },
    { env: fakeClaude() },
  );
});
