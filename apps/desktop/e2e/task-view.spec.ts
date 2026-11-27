import {
  type ElectronApplication,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";
import { expectNoAccessibilityViolations } from "@repo/e2e/accessibility";

import { atWideWindow, expectLayoutUncovered } from "./board-screen.js";
import { cleanCreatedTasks, createTask } from "./created-task.js";
import { withApp } from "./launch-app.js";
import { fakeClaude } from "./new-task-screen.js";
import { reader, taskPanel } from "./reader-screen.js";

const PROMPT = "Fix the login form\n\nIt fails on Safari.";
const TITLE = "Fix the login form";
const BRANCH = "verdikt/fix-the-login-form";
const VIEW_URL = /\/tasks\/([0-9a-f-]{36})$/u;

test.afterEach(() => {
  cleanCreatedTasks();
});

function withCreatedTask(
  use: (app: ElectronApplication, page: Page) => Promise<void>,
): Promise<void> {
  return withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      const { taskId } = await createTask(app, page, PROMPT);
      await taskRow(page, TITLE).click();
      await expect(page).toHaveURL(new RegExp(`/tasks/${taskId}$`, "u"));
      await expect(title(page)).toHaveText(TITLE);
      await expect(meta(page)).toContainText(BRANCH);
      await use(app, page);
    },
    { env: fakeClaude() },
  );
}

function taskRow(page: Page, name: string): Locator {
  return page
    .getByRole("tree", { name: "Tasks" })
    .getByRole("treeitem", { level: 1, name, exact: true });
}

function title(page: Page): Locator {
  return page.getByRole("heading", { level: 1 });
}

function breadcrumb(page: Page): Locator {
  return page.getByRole("navigation", { name: "Breadcrumb" });
}

function meta(page: Page): Locator {
  return page.getByRole("main", { name: "Task" });
}

function titleField(page: Page): Locator {
  return page.getByRole("textbox", { name: "Task title" });
}

async function openMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
}

test("a click on a task opens its view and unfolds it, the chevron only folds it, and the view meets WCAG 2.2 AA", async () => {
  await withCreatedTask(async (_app, page) => {
    const row = taskRow(page, TITLE);
    const opened = page.url();
    expect(opened).toMatch(VIEW_URL);
    await expect(row).toHaveAttribute("aria-expanded", "true");
    await expect(row).toHaveAttribute("aria-selected", "true");

    await row.locator("[data-chevron]").click();
    await expect(row).toHaveAttribute("aria-expanded", "false");
    expect(page.url()).toBe(opened);

    await expect(breadcrumb(page)).toHaveText(`platform/${TITLE}`);
    const separator = breadcrumb(page).getByText("/", { exact: true });
    await expect(separator).toHaveCSS("color", /\/ 0\.5\)$/u);
    for (const part of [breadcrumb(page).getByText("platform"), separator]) {
      await expect(part).toHaveCSS("line-height", "18.2px");
    }
    await expect(
      title(page).getByRole("button", { name: TITLE }),
    ).toHaveAttribute("title", "Click to rename");
    await expect(meta(page)).toContainText("platform");
    await expect(meta(page)).toContainText(BRANCH);
    await expect(
      page.getByRole("complementary", { name: "Task panel" }),
    ).toHaveCount(0);

    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await expectNoAccessibilityViolations(page, { electron: true });
    }
  });
});

test("the title renames from a click or the menu, Esc drops the change, and the new title shows in the sidebar and stays after a reload", async () => {
  await withCreatedTask(async (_app, page) => {
    const titleButton = title(page).getByRole("button", { name: TITLE });
    const read = await titleButton.boundingBox();
    await titleButton.click();
    await expect(titleField(page)).toBeFocused();
    const editing = await titleField(page).boundingBox();
    expect(read?.x).toBe(editing?.x);
    expect(read?.width).toBe(editing?.width);
    await titleField(page).fill("Dropped title");
    await page.keyboard.press("Escape");
    await expect(title(page)).toHaveText(TITLE);

    await title(page).getByRole("button", { name: TITLE }).click();
    await titleField(page).fill("  Fix Safari login  ");
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("Fix Safari login");
    await expect(breadcrumb(page)).toHaveText("platform/Fix Safari login");
    await expect(taskRow(page, "Fix Safari login")).toBeVisible();

    await openMenu(page);
    await page.getByRole("menuitem", { name: "Rename" }).click();
    await expect(titleField(page)).toBeFocused();
    await titleField(page).fill("Fix the Safari login");
    await titleField(page).blur();
    await expect(title(page)).toHaveText("Fix the Safari login");

    await page.reload();
    await expect(title(page)).toHaveText("Fix the Safari login");
    await expect(taskRow(page, "Fix the Safari login")).toBeVisible();
  });
});

test("Copy branch name puts the branch on the clipboard and says so", async () => {
  await withCreatedTask(async (app, page) => {
    await openMenu(page);
    await page.getByRole("menuitem", { name: "Copy branch name" }).click();

    await expect(page.getByText("Branch name copied")).toBeVisible();
    await expect
      .poll(() => app.evaluate(({ clipboard }) => clipboard.readText()))
      .toBe(BRANCH);
  });
});

test("the view lists task.md first under the task's title, keeps the list layout in the URL after a reload, and both layouts meet WCAG 2.2 AA", async () => {
  await withCreatedTask(async (_app, page) => {
    const section = page.getByRole("region", { name: "Documents" });
    const items = page
      .getByRole("list", { name: "Documents" })
      .getByRole("listitem");
    await expect(items).toHaveCount(1);
    await expect(section.getByText("1", { exact: true })).toBeVisible();
    const prompt = items.first();
    await expect(prompt).toHaveAttribute("aria-posinset", "1");
    await expect(prompt.getByText(TITLE)).toHaveCount(1);
    await expect(prompt).toContainText("It fails on Safari.");
    await expect(prompt).toContainText("task.mdinitial prompt");
    await expect(prompt).toContainText("now");
    await expect(prompt.getByRole("img", { name: "Markdown" })).toBeVisible();
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await expectNoAccessibilityViolations(page, { electron: true });
    }

    const layout = page.getByRole("group", { name: "Layout" });
    await layout.getByRole("link", { name: "List" }).click();
    await expect(page).toHaveURL(/\?view=list$/u);
    await expect(layout.getByRole("link", { name: "List" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(prompt).toContainText("task.md· initial prompt");
    await page.mouse.move(0, 0);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await expectNoAccessibilityViolations(page, { electron: true });
    }

    await page.reload();
    await expect(page).toHaveURL(/\?view=list$/u);
    await expect(prompt).toContainText("task.md· initial prompt");

    await layout.getByRole("link", { name: "Grid" }).click();
    await expect(page).toHaveURL(VIEW_URL);
    await expect(prompt).toContainText("task.mdinitial prompt");
  });
});

test("the layout toggle stays visible beside the sessions, panel closed or open, at 1280 and 1440 px wide", async () => {
  await withCreatedTask(async (_app, page) => {
    const sessions = page.getByRole("region", { name: "Sessions" });
    await expectLayoutUncovered(meta(page), sessions);

    await page
      .getByRole("list", { name: "Documents" })
      .getByRole("listitem")
      .filter({ hasText: "task.md" })
      .getByRole("link")
      .click();
    await expect(reader(page, "task.md")).toBeVisible();
    await expect(taskPanel(page)).toBeVisible();
    await expectLayoutUncovered(meta(page), sessions);

    await atWideWindow(page, () => expectLayoutUncovered(meta(page), sessions));
  });
});

test("the view lists the task's sessions beside its documents, a session opens its own screen, New session opens New session, and the section meets WCAG 2.2 AA", async () => {
  await withCreatedTask(async (_app, page) => {
    const section = page.getByRole("region", { name: "Sessions" });
    await expect(section.getByText("1", { exact: true })).toBeVisible();
    const sessions = section.getByRole("list").getByRole("link");
    await expect(sessions).toHaveCount(1);
    await expect(sessions.first()).toContainText(TITLE);
    await expect(sessions.first()).toContainText(/^On/u);
    await expect(sessions.first()).toContainText("now");
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await expectNoAccessibilityViolations(page, { electron: true });
    }

    await sessions.first().click();
    await expect(page).toHaveURL(
      /\/tasks\/[0-9a-f-]{36}\/sessions\/[0-9a-f-]{36}$/u,
    );
    await taskRow(page, TITLE).click();
    await section.getByRole("link", { name: "New session" }).click();
    await expect(page).toHaveURL(/\/tasks\/[0-9a-f-]{36}\/new-session$/u);
    await expect(
      page.getByRole("heading", { level: 1, name: "New session" }).first(),
    ).toBeVisible();
  });
});
