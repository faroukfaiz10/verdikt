import {
  type ElectronApplication,
  expect,
  type Page,
  test,
} from "@playwright/test";

import {
  commentOnDocument,
  focusSession,
  openCommentsMenu,
  openDocument,
  pasteDialog,
  sessionScreen,
  typePrompt,
} from "./comments-screen.js";
import { cleanCreatedTasks, createTask } from "./created-task.js";
import { agentPids, fakeClaudeState, pastedTexts } from "./fake-claude.js";
import { withApp } from "./launch-app.js";
import { fakeClaude } from "./new-task-screen.js";
import {
  backToClaude,
  commentThread,
  reader,
  writeTaskDocument,
} from "./reader-screen.js";
import { openSessionView, sessionRow } from "./session-screen.js";
import {
  addHookedSession,
  comeBackToTheApp,
  glyphOf,
  taskRow,
  typeHook,
} from "./session-status-screen.js";

const WINDOW = { width: 1440, height: 900 };
const TITLE = "Paste the comments";
const SECOND = "Second session";
const FIRST_QUOTE = "throttle every token";
const SECOND_QUOTE = "second paragraph keeps";
const PLAN = [
  "# The plan",
  "",
  "We throttle every token by key.",
  "",
  "The second paragraph keeps going.",
  "",
].join("\n");
const BASH = { tool_name: "Bash", tool_input: { command: "rm -rf build" } };
const FIRST_RADIO = new RegExp(`^${TITLE}`, "u");
const SECOND_RADIO = new RegExp(`^${SECOND}`, "u");
const SESSION_URL = /\/tasks\/([^/]+)\/sessions\/([^/?#]+)/u;

type Prepared = {
  taskId: string;
  taskFolder: string;
  firstId: string;
  firstPid: number;
};

test.afterEach(() => {
  cleanCreatedTasks();
});

function sessionIdOf(page: Page): string {
  return SESSION_URL.exec(page.url())?.[2] ?? "";
}

async function reloadSoStatusesReachTheApp(
  page: Page,
  created: { taskId: string; sessionId: string },
): Promise<void> {
  await page.reload();
  await expect(taskRow(page, TITLE)).toBeVisible();
  await backToClaude(page, created);
  await expect(sessionRow(page, TITLE)).toBeVisible();
  await expect(sessionScreen(page)).toContainText("fake claude");
}

function onlyAgentPid(): number {
  const pids = agentPids(fakeClaudeState());
  expect(pids).toHaveLength(1);
  return pids[0] ?? 0;
}

async function taskWithThreads(
  app: ElectronApplication,
  page: Page,
): Promise<Prepared> {
  const created = await createTask(app, page, TITLE);
  const { taskId, taskFolder } = created;
  writeTaskDocument(taskFolder, "plan.md", PLAN);
  await commentOnDocument(page, {
    taskId,
    name: "plan.md",
    quotes: [FIRST_QUOTE, SECOND_QUOTE],
  });
  await reloadSoStatusesReachTheApp(page, created);
  await typePrompt(page);
  return {
    taskId,
    taskFolder,
    firstId: created.sessionId,
    firstPid: onlyAgentPid(),
  };
}

async function promptText(page: Page): Promise<string> {
  return (
    (await pasteDialog(page)
      .getByLabel("Prompt text", { exact: true })
      .textContent()) ?? ""
  );
}

test("Paste to agent types exactly the preview into the chosen session's prompt, sends nothing, and shows that session beside the document", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await page.setViewportSize(WINDOW);
      const prepared = await taskWithThreads(app, page);
      await addHookedSession(page, SECOND);
      const secondId = sessionIdOf(page);
      await typePrompt(page);
      const pids = agentPids(fakeClaudeState());
      expect(pids).toHaveLength(2);
      const secondPid = pids.find((pid) => pid !== prepared.firstPid) ?? 0;
      await openSessionView(
        page,
        { taskId: prepared.taskId, sessionId: prepared.firstId },
        TITLE,
      );
      const shown = await openDocument(page, "plan.md");

      await shown
        .locator("[data-block]")
        .filter({ hasText: FIRST_QUOTE })
        .getByRole("button", { name: "1 comment on this passage" })
        .click();
      await commentThread(page, FIRST_QUOTE)
        .getByRole("button", { name: "Paste to agent" })
        .click();
      const dialog = pasteDialog(page);
      await expect(dialog).toHaveAccessibleName("Paste to agent");
      await expect(
        dialog.getByRole("radio", { name: FIRST_RADIO }),
      ).toBeChecked();
      await dialog.getByRole("radio", { name: SECOND_RADIO }).click();
      await expect(
        dialog.getByRole("radio", { name: SECOND_RADIO }),
      ).toBeChecked();
      const preview = await promptText(page);
      expect(preview).toContain(`> ${FIRST_QUOTE}`);
      await dialog.getByRole("button", { name: /^Paste/u }).click();

      await expect(dialog).toBeHidden();
      await expect(page).toHaveURL(
        new RegExp(`/tasks/${prepared.taskId}/sessions/${secondId}`, "u"),
      );
      await expect(reader(page, "plan.md")).toBeVisible();
      await expect(sessionScreen(page)).toContainText(
        `pasted:${String(preview.length)}`,
      );
      expect(pastedTexts(fakeClaudeState(), secondPid)).toEqual([preview]);
      expect(pastedTexts(fakeClaudeState(), prepared.firstPid)).toEqual([]);
      await expect(sessionScreen(page)).not.toContainText("echo:");

      await focusSession(page);
      await page.keyboard.press("Enter");
      await expect(sessionScreen(page)).toContainText(
        `echo:${preview.split("\n")[0] ?? ""}`,
      );

      const menu = await openCommentsMenu(page);
      await menu
        .getByRole("button", { name: "Paste all comments to agent" })
        .click();
      await expect(dialog).toHaveAccessibleName("Paste all comments to agent");
      const all = await promptText(page);
      expect(all).toContain(`> ${FIRST_QUOTE}`);
      expect(all).toContain(`> ${SECOND_QUOTE}`);
    },
    { env: fakeClaude() },
  );
});

test("Paste all comments to agent lists the outdated thread too, and a session waiting on a permission cannot be pasted into", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      await page.setViewportSize(WINDOW);
      const prepared = await taskWithThreads(app, page);
      const shown = await openDocument(page, "plan.md");
      writeTaskDocument(
        prepared.taskFolder,
        "plan.md",
        PLAN.replace("We throttle every token by key.", "We cap each caller."),
      );
      await expect(
        shown.getByRole("region", { name: "Outdated comments" }),
      ).toBeVisible();

      await focusSession(page);
      await comeBackToTheApp(page);
      await typeHook(page, "UserPromptSubmit", { prompt: TITLE });
      await typeHook(page, "PreToolUse", { ...BASH, tool_use_id: "tool-1" });
      await typeHook(page, "PermissionRequest", BASH);
      await expect(glyphOf(sessionRow(page, TITLE))).toHaveAccessibleName(
        "Needs input",
      );

      const menu = await openCommentsMenu(page);
      await menu
        .getByRole("button", { name: "Paste all comments to agent" })
        .click();
      const dialog = pasteDialog(page);
      await expect(dialog).toHaveAccessibleName("Paste all comments to agent");
      const all = await promptText(page);
      expect(all).toContain(`> ${FIRST_QUOTE}`);
      expect(all).toContain("(this passage has changed since the comment)");
      expect(all).toContain(`> ${SECOND_QUOTE}`);
      await expect(
        dialog.getByRole("radio", { name: FIRST_RADIO }),
      ).toBeChecked();
      await expect(dialog.getByRole("alert")).toContainText(
        "This session is waiting on a permission.",
      );
      await expect(
        dialog.getByRole("button", { name: /^Paste/u }),
      ).toBeDisabled();
      expect(pastedTexts(fakeClaudeState(), prepared.firstPid)).toEqual([]);
    },
    { env: fakeClaude() },
  );
});
