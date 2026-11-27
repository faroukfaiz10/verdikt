import {
  type ElectronApplication,
  expect,
  type Page,
  test,
} from "@playwright/test";

import { cleanCreatedTasks, createTask } from "./created-task.js";
import { withApp } from "./launch-app.js";
import { keepMachineClipboard } from "./machine-clipboard.js";
import { openSessionView } from "./session-screen.js";
import { expectTerminalText, terminalScreen } from "./terminal-screen.js";

const PROMPT = "Copy what I ask";
const BEFORE = "what the clipboard held before";

test.afterEach(() => {
  cleanCreatedTasks();
});

async function typeLine(page: Page, text: string): Promise<void> {
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
}

function clipboardText(app: ElectronApplication): Promise<string> {
  return app.evaluate(({ clipboard }) => clipboard.readText());
}

test("a program in the terminal writes the clipboard, the last of a burst, and never reads it", async () => {
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const restore = await keepMachineClipboard(app);
    try {
      const page = await app.firstWindow();
      const created = await createTask(app, page, PROMPT);
      await openSessionView(page, created, PROMPT);
      await expect(terminalScreen(page)).toContainText("fake claude");
      await app.evaluate(
        ({ clipboard }, text) => clipboard.writeText(text),
        BEFORE,
      );

      await typeLine(page, "copy hello");
      await expectTerminalText(page, "copied:1");
      await expect.poll(() => clipboardText(app)).toBe("hello");

      await typeLine(page, "copy a b c");
      await expectTerminalText(page, "copied:3");
      await expect.poll(() => clipboardText(app)).toBe("c");

      await typeLine(page, "read-clipboard");
      await expectTerminalText(page, "clipboard-answer:none");
      expect(await clipboardText(app)).toBe("c");
    } finally {
      await restore();
    }
  });
});
