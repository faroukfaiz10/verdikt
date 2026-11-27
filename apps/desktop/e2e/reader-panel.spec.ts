import { basename } from "node:path";

import { expect, type Page, test } from "@playwright/test";

import { cleanCreatedTasks, createTask } from "./created-task.js";
import { withApp } from "./launch-app.js";
import { fakeClaude, scanBothThemes } from "./new-task-screen.js";
import {
  agentWrites,
  backToClaude,
  taskDocumentRow,
  taskDocumentList,
  emptyFramesShowing,
  expectRightPanelWidth,
  fullPageButton,
  openAddFile,
  openFiles,
  reader,
  recordedPanelWidths,
  recordPanelWidths,
  reloadWithTab,
  tab,
  taskPanel,
  writeTaskDocument,
} from "./reader-screen.js";
import { showTaskView, taskRow } from "./session-status-screen.js";

const WINDOW = { width: 1440, height: 900 };

const PLAN = `# The plan

We limit every token to 100 requests per minute.

\`\`\`ts
export const limit = 100;
\`\`\`
`;

const NOTES = "# Notes\n\nWhat was found while working.\n";

test.afterEach(() => {
  cleanCreatedTasks();
});

async function sized(page: Page): Promise<void> {
  await page.setViewportSize(WINDOW);
}

function search(page: Page): Record<string, string> {
  return Object.fromEntries(new URL(page.url()).searchParams);
}

async function expectSidebarWidth(page: Page, width: number): Promise<void> {
  await expect
    .poll(async () =>
      Math.round(
        (
          await page
            .getByRole("complementary", { name: "Sidebar" })
            .boundingBox()
        )?.width ?? -1,
      ),
    )
    .toBe(width);
}

function folderOf(taskFolder: string): string {
  return `.verdikt/tasks/${basename(taskFolder)}`;
}

test("a .md the agent writes shows up at the top of the panel, which leaves task.md out, opens in a tab at the reading width, and closing it brings the list back", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await sized(page);
      const created = await createTask(app, page, "Write a plan");
      const { taskFolder } = created;
      await backToClaude(page, created);
      await expect(taskPanel(page).getByText(/No documents yet/)).toBeVisible();
      await expectRightPanelWidth(page, 300);

      await agentWrites(page, `${folderOf(taskFolder)}/plan.md`);

      await expect(taskDocumentList(page).getByRole("listitem")).toHaveCount(1);
      await expect(
        taskDocumentList(page).getByRole("listitem").first(),
      ).toContainText("plan.md");

      await recordPanelWidths(page);
      await taskDocumentRow(page, "plan.md").getByRole("link").click();
      await expect(tab(page, "plan.md")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expectRightPanelWidth(page, 620);
      expect(await recordedPanelWidths(page)).toEqual([300, 620]);
      await expect(reader(page, "plan.md")).toBeVisible();
      await expect(
        taskPanel(page).getByRole("button", { name: "Open a file" }),
      ).toBeVisible();
      await expect(fullPageButton(page)).toHaveAttribute(
        "aria-pressed",
        "false",
      );

      await recordPanelWidths(page);
      await taskPanel(page)
        .getByRole("button", { name: "Close plan.md", includeHidden: true })
        .click();
      await expect(taskDocumentList(page)).toBeVisible();
      await expectRightPanelWidth(page, 300);
      expect(await recordedPanelWidths(page)).toEqual([620, 300]);
      expect(search(page)).toEqual({});
    },
    { env: fakeClaude() },
  );
});

test("a tab never shown before appears without an empty frame, and the panel keeps each tab's place", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await sized(page);
      const { taskFolder } = await createTask(app, page, "Read two notes");
      writeTaskDocument(taskFolder, "plan.md", PLAN);
      writeTaskDocument(taskFolder, "notes.md", NOTES);
      await expect(taskDocumentList(page).getByRole("listitem")).toHaveCount(2);

      await taskDocumentRow(page, "plan.md").getByRole("link").click();
      await expect(reader(page, "plan.md")).toBeVisible();
      const folder = folderOf(taskFolder);
      await reloadWithTab(page, `${folder}/notes.md`);
      await expect(tab(page, "notes.md")).toHaveAttribute(
        "aria-selected",
        "false",
      );
      await expect(reader(page, "plan.md")).toBeVisible();

      expect(await emptyFramesShowing(page, "notes.md")).toBe(0);
      await expect(reader(page, "notes.md")).toBeVisible();

      await tab(page, "plan.md").click();
      await taskPanel(page)
        .getByRole("button", { name: "Source" })
        .first()
        .click();
      await expect(reader(page, "plan.md, source")).toBeVisible();
      await tab(page, "notes.md").click();
      await expect(reader(page, "notes.md")).toBeVisible();
      await tab(page, "plan.md").click();
      await expect(reader(page, "plan.md, source")).toBeVisible();
      expect(search(page)).toMatchObject({ dv: "source" });
    },
    { env: fakeClaude() },
  );
});

test("the tabs follow the user through the task, survive a reload, and close on another task", async () => {
  test.setTimeout(120_000);
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await sized(page);
      const { repo } = await createTask(app, page, "First task");
      const { taskFolder } = await createTask(app, page, "Second task", {
        repo,
      });
      writeTaskDocument(taskFolder, "plan.md", PLAN);
      await taskDocumentRow(page, "plan.md").getByRole("link").click();
      await expect(reader(page, "plan.md")).toBeVisible();

      await showTaskView(page, "Second task");
      await expect(tab(page, "plan.md")).toBeVisible();
      await expectRightPanelWidth(page, 620);

      await page.reload();
      await expect(tab(page, "plan.md")).toBeVisible();
      await expect(reader(page, "plan.md")).toBeVisible();

      await taskRow(page, "First task").click();
      await expect(taskPanel(page)).toHaveCount(0);
      expect(search(page)).toEqual({});

      await taskRow(page, "Second task").click();
      await expect(taskPanel(page)).toHaveCount(0);
    },
    { env: fakeClaude() },
  );
});

test("a card and a row of the task view open their document in the panel, and unfold it once hidden", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await sized(page);
      const { taskFolder } = await createTask(app, page, "Open from the view");
      writeTaskDocument(taskFolder, "plan.md", PLAN);
      await showTaskView(page, "Open from the view");
      await expect(taskPanel(page)).toHaveCount(0);
      const documents = page.getByRole("list", { name: "Documents" });

      await documents
        .getByRole("listitem")
        .filter({ hasText: "plan.md" })
        .getByRole("link")
        .click();
      await expect(reader(page, "plan.md")).toBeVisible();
      await expectRightPanelWidth(page, 620);

      await taskPanel(page)
        .getByRole("button", { name: "Close plan.md", includeHidden: true })
        .click();
      await expect(taskPanel(page)).toHaveCount(0);

      await page
        .getByRole("group", { name: "Layout" })
        .getByRole("link", { name: "List" })
        .click();
      await documents
        .getByRole("listitem")
        .filter({ hasText: "task.md" })
        .getByRole("link")
        .click();
      await expect(reader(page, "task.md")).toBeVisible();

      await taskPanel(page)
        .getByRole("button", { name: "Hide right panel" })
        .click();
      await expectRightPanelWidth(page, 0);
      await documents
        .getByRole("listitem")
        .filter({ hasText: "task.md" })
        .getByRole("link")
        .click();
      await expectRightPanelWidth(page, 620);
    },
    { env: fakeClaude() },
  );
});

test("dragging the panel widens it as far as the sidebar allows and writes that width into the URL, and a double-click gives back 620", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await sized(page);
      const { taskFolder } = await createTask(app, page, "Resize the reader");
      writeTaskDocument(taskFolder, "plan.md", PLAN);
      await taskDocumentRow(page, "plan.md").getByRole("link").click();
      await expectRightPanelWidth(page, 620);
      const handle = page.getByRole("separator", {
        name: "Resize right panel",
      });
      const box = await handle.boundingBox();
      if (box === null) throw new Error("the separator is not shown");

      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 - 200, box.y + 40, {
        steps: 8,
      });
      await page.mouse.up();

      await expectRightPanelWidth(page, 740);
      await expectSidebarWidth(page, 260);
      expect(search(page)).toMatchObject({ dw: "740" });

      await handle.dblclick();
      await expectRightPanelWidth(page, 620);
      expect(search(page)).not.toHaveProperty("dw");
    },
    { env: fakeClaude() },
  );
});

test("a code block is coloured by the reader's worker while the page compiles no WebAssembly, and the reader passes axe in both themes", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await sized(page);
      const { taskFolder } = await createTask(app, page, "Colour the code");
      writeTaskDocument(taskFolder, "plan.md", PLAN);
      await taskDocumentRow(page, "plan.md").getByRole("link").click();

      await expect(
        reader(page, "plan.md").locator("[data-ink]").first(),
      ).toBeVisible();
      const compiled = await page.evaluate(async () => {
        try {
          await WebAssembly.compile(
            new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]),
          );
          return true;
        } catch {
          return false;
        }
      });
      expect(compiled).toBe(false);
      await expect(openFiles(page)).toBeVisible();

      await scanBothThemes(page);
    },
    { env: fakeClaude() },
  );
});

test("the + opens the files of the task in a popover, marks the open ones, and opens another one as a tab", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await sized(page);
      const { taskFolder } = await createTask(app, page, "Add a tab");
      writeTaskDocument(taskFolder, "plan.md", PLAN);
      writeTaskDocument(taskFolder, "notes.md", NOTES);
      await expect(taskDocumentList(page).getByRole("listitem")).toHaveCount(2);
      await taskDocumentRow(page, "plan.md").getByRole("link").click();
      await expect(reader(page, "plan.md")).toBeVisible();

      const popover = await openAddFile(page);
      await expect(popover).toContainText("On");
      const artifacts = popover.getByRole("list", { name: "Artifacts" });
      await expect(
        artifacts.getByRole("link", { name: /plan\.md/ }),
      ).toHaveAttribute("data-open", "");
      await artifacts.getByRole("link", { name: /notes\.md/ }).click();

      await expect(popover).toBeHidden();
      await expect(tab(page, "notes.md")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(tab(page, "plan.md")).toBeVisible();
      await expect(reader(page, "notes.md")).toBeVisible();
      expect(search(page)).toMatchObject({
        doc: `${folderOf(taskFolder)}/notes.md`,
      });

      const again = await openAddFile(page);
      await page.keyboard.press("Escape");
      await expect(again).toBeHidden();
    },
    { env: fakeClaude() },
  );
});
