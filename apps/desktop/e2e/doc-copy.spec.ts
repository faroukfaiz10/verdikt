import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";

import {
  type ElectronApplication,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";

import { openDocument } from "./comments-screen.js";
import { cleanCreatedTasks, createTask } from "./created-task.js";
import { withApp } from "./launch-app.js";
import { keepMachineClipboard } from "./machine-clipboard.js";
import { fakeClaude } from "./new-task-screen.js";
import { tab, taskPanel, writeTaskDocument } from "./reader-screen.js";
import {
  ADDRESS,
  connectedApp,
  docLink,
  followLink,
  publicScheme,
} from "./server-screen.js";
import { leaveSettings } from "./sync-screen.js";
import { NORTHWIND, TestServer } from "./test-server.js";

const FAKE_TEAM = { VERDIKT_FAKE_TEAM: "60" };

const PLAN = "# Plan\n\nMine.\n";

test.afterEach(() => {
  cleanCreatedTasks();
});

function toast(page: Page, text: string): Locator {
  return page.locator("[data-sonner-toast]").filter({ hasText: text });
}

function copyMenu(page: Page): Locator {
  return taskPanel(page).getByRole("button", { name: "Copy link or path" });
}

async function copied(
  app: ElectronApplication,
  page: Page,
  copy: () => Promise<void>,
  said: string,
): Promise<string> {
  const restore = await keepMachineClipboard(app);
  try {
    await copy();
    const shown = toast(page, said);
    await expect(shown).toBeVisible();
    const text = await app.evaluate(({ clipboard }) => clipboard.readText());
    await expect(shown).toContainText(text);
    return text;
  } finally {
    await restore();
  }
}

function fromMenu(page: Page, entry: "Copy link" | "Copy path") {
  return async () => {
    await copyMenu(page).click();
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem")).toHaveText([
      "Copy link",
      "Copy path",
    ]);
    await menu.getByRole("menuitem", { name: entry }).click();
    await expect(menu).toBeHidden();
  };
}

async function follow(
  app: ElectronApplication,
  shown: Page,
  link: { taskId: string; path: string },
): Promise<void> {
  expect(
    await followLink(
      app,
      docLink({ scheme: await publicScheme(app), ...link }),
    ),
  ).toBe(true);
  await expect(tab(shown, basename(link.path))).toHaveAttribute(
    "aria-selected",
    "true",
  );
}

function withServer(
  use: (app: ElectronApplication, page: Page) => Promise<void>,
  env: Record<string, string> = {},
): Promise<void> {
  const server = new TestServer(test.info().outputPath("test-server"));
  server.write(NORTHWIND);
  return withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      await use(app, await connectedApp(app, "light"));
    },
    { env: { ...server.env, ...FAKE_TEAM, ...env } },
  );
}

function expectFile(path: string, text: string): void {
  expect(existsSync(path)).toBe(true);
  expect(readFileSync(path, "utf8")).toBe(text);
}

test.describe("copying a document", () => {
  test.skip(process.platform !== "darwin", "macOS only for now");

  test("of mine while connected offers its link and its path in a menu, each copied as is", async () => {
    await withServer(async (app, shown) => {
      await leaveSettings(shown);
      const created = await createTask(app, shown, "Write a plan");
      writeTaskDocument(created.taskFolder, "plan.md", PLAN);
      const path = `.verdikt/tasks/${basename(created.taskFolder)}/plan.md`;
      await follow(app, shown, { taskId: created.taskId, path });

      const link = await copied(
        app,
        shown,
        fromMenu(shown, "Copy link"),
        "Link copied",
      );
      const absolute = await copied(
        app,
        shown,
        fromMenu(shown, "Copy path"),
        "Path copied",
      );

      expect(link).toBe(`${ADDRESS}/d/${created.taskId}/${path}`);
      expect(absolute.endsWith(`/${path}`)).toBe(true);
      expectFile(absolute, PLAN);
      await expect(copyMenu(shown)).toBeFocused();
    }, fakeClaude());
  });

  test("of mine in solo copies its path on a click, and names no link", async () => {
    await withApp(
      test.info().outputPath("user-data"),
      async (app) => {
        const shown = await app.firstWindow();
        const created = await createTask(app, shown, "Write a plan");
        writeTaskDocument(created.taskFolder, "plan.md", PLAN);
        await openDocument(shown, "plan.md");

        const button = taskPanel(shown).getByRole("button", {
          name: "Copy path",
        });
        const absolute = await copied(
          app,
          shown,
          () => button.click(),
          "Path copied",
        );

        expect(absolute.startsWith(created.worktree)).toBe(true);
        expectFile(absolute, PLAN);
        await expect(shown.getByRole("menu")).toHaveCount(0);
        await expect(
          shown.getByRole("button", { name: /Copy link/u }),
        ).toHaveCount(0);
        await expect(shown.getByText("Copy link", { exact: true })).toHaveCount(
          0,
        );
      },
      { env: fakeClaude() },
    );
  });
});
