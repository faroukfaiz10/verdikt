import type { Locator, Page } from "@playwright/test";

function escaped(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
}

export function onOrOff(title: string): RegExp {
  return new RegExp(`^${escaped(title)}(?:, (?:off|paused))?$`, "u");
}

export function sidebarTaskRow(page: Page, title: string): Locator {
  return page
    .getByRole("tree", { name: "Tasks" })
    .getByRole("treeitem", { level: 1, name: onOrOff(title) });
}
