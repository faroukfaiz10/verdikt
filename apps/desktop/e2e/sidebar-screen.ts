import type { Locator, Page } from "@playwright/test";

function escaped(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
}

export function sidebarTaskRow(page: Page, title: string): Locator {
  return page.getByRole("tree", { name: "Tasks" }).getByRole("treeitem", {
    level: 1,
    name: new RegExp(`^${escaped(title)}(?:, off)?$`, "u"),
  });
}
