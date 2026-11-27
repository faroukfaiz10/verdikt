import { expect, type Locator, type Page } from "@playwright/test";

import { APP_URL, sidebar } from "./server-screen.js";

const BOARD_URL = `${APP_URL}board`;

export const COLUMN_STEP = 256 + 12;

export const CARD_STEP = 60 + 6;

export const COLUMN_OVERSCAN = 1;

export const CARD_OVERSCAN = 4;

export function boardEntry(page: Page): Locator {
  return sidebar(page)
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Board", exact: true });
}

export function board(page: Page): Locator {
  return page.getByRole("main", { name: "Board" });
}

export function boardScroller(page: Page): Locator {
  return board(page).getByRole("region", { name: "Board columns" });
}

export function boardColumns(page: Page): Locator {
  return board(page)
    .getByRole("group", { name: "Members" })
    .getByRole("region");
}

export function myColumn(page: Page): Locator {
  return boardColumns(page).filter({
    has: page.getByText(/\(you\)$/u),
  });
}

export function boardCards(page: Page): Locator {
  return board(page).getByRole("listitem");
}

function isBoardPath(url: URL): boolean {
  return `${url.protocol}//${url.host}${url.pathname}` === BOARD_URL;
}

export async function openBoard(page: Page): Promise<void> {
  const backToApp = page.getByRole("link", { name: "Back to app" });
  if (await backToApp.isVisible()) {
    await backToApp.click();
  }
  await boardEntry(page).click();
  await expect(page).toHaveURL(isBoardPath);
  await expect(myColumn(page)).toBeVisible();
  await expect(myColumn(page).getByRole("link").first()).toBeVisible();
}

function colleagueCard(page: Page): Locator {
  return boardColumns(page).nth(1).getByRole("link").first();
}

export function memberTask(page: Page): Locator {
  return page.getByRole("main", { name: /s task$/u });
}

export function breadcrumb(page: Page): Locator {
  return page.getByRole("navigation", { name: "Breadcrumb" });
}

export function selectedTaskRows(page: Page): Locator {
  return page
    .getByRole("tree", { name: "Tasks" })
    .getByRole("treeitem", { selected: true });
}

export async function openColleagueTask(page: Page): Promise<void> {
  await openBoard(page);
  await colleagueCard(page).click();
  await expect(page).toHaveURL(/\/board\/tasks\/[0-9a-f-]{36}$/u);
}

const DEFAULT_WINDOW = { width: 1280, height: 820 };

const WIDE_WINDOW = { width: 1440, height: 900 };

export async function atWideWindow(
  page: Page,
  use: () => Promise<void>,
): Promise<void> {
  await page.setViewportSize(WIDE_WINDOW);
  try {
    await use();
  } finally {
    await page.setViewportSize(DEFAULT_WINDOW);
  }
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlaps(a: Rect | null, b: Rect | null): boolean {
  if (a === null || b === null) {
    return true;
  }
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

async function toggleOverlapsBeside(
  layout: Locator,
  beside: Locator,
): Promise<boolean> {
  return overlaps(await layout.boundingBox(), await beside.boundingBox());
}

function coveredLinks(layout: Locator): Promise<string[]> {
  return layout.evaluate((group) =>
    [...group.querySelectorAll("a")]
      .filter((link) => {
        const linkRect = link.getBoundingClientRect();
        const hit = document.elementFromPoint(
          linkRect.x + linkRect.width / 2,
          linkRect.y + linkRect.height / 2,
        );
        return hit === null || !link.contains(hit);
      })
      .map((link) => link.textContent ?? ""),
  );
}

export async function expectLayoutUncovered(
  view: Locator,
  beside: Locator,
): Promise<void> {
  const layout = view.getByRole("group", { name: "Layout" });
  await expect(layout).toBeVisible();
  await expect(beside).toBeVisible();
  await expect(layout.getByRole("link")).toHaveCount(2);
  await expect
    .poll(() => toggleOverlapsBeside(layout, beside), {
      message: "the layout toggle overlaps the column beside it",
    })
    .toBe(false);
  await expect
    .poll(() => coveredLinks(layout), {
      message: "a layout link is covered by another element",
    })
    .toEqual([]);
}
