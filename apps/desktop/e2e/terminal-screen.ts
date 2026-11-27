import { expect, type Locator, type Page } from "@playwright/test";

export function terminalScreen(page: Page): Locator {
  return page.locator(".xterm-accessibility-tree");
}

export async function expectTerminalText(
  page: Page,
  text: string,
): Promise<void> {
  await expect(terminalScreen(page)).toContainText(text);
}

export async function focusTerminal(page: Page): Promise<void> {
  await page.locator(".xterm", { has: terminalScreen(page) }).click();
  await expect(page.locator(".xterm-helper-textarea")).toBeFocused();
}
