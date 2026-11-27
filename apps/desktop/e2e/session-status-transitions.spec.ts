import {
  type ElectronApplication,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";

import { withApp } from "./launch-app.js";
import type { ScriptRepo } from "./script-tasks.js";
import { tokenColor } from "./server-screen.js";
import { sessionOffBar, sessionRow } from "./session-screen.js";
import {
  glyphOf,
  headerGlyph,
  showTaskView,
  startHookedSession,
  taskNeedsYou,
  typeCrash,
  typeHook,
} from "./session-status-screen.js";

const TITLE = "Fix the login";
const SESSION_OFF = /This session is off\. Its conversation is kept\./u;
const QUESTION = {
  tool_name: "AskUserQuestion",
  tool_use_id: "question-1",
  tool_input: { questions: [{ question: "Which browser?" }] },
};

const scratch: ScriptRepo[] = [];

test.afterEach(() => {
  for (const made of scratch.splice(0)) made.remove();
});

async function startWorking(
  app: ElectronApplication,
  page: Page,
): Promise<void> {
  scratch.push(await startHookedSession(app, page, TITLE));
  await typeHook(page, "UserPromptSubmit", { prompt: TITLE });
  await expect(glyphOf(sessionRow(page, TITLE))).toHaveAccessibleName(
    "Working",
  );
}

function sessionTitleLink(page: Page): Locator {
  return sessionRow(page, TITLE).getByRole("link", { name: TITLE });
}

test("a question from claude shows Needs input in amber and raises the session's title to full ink", async () => {
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const page = await app.firstWindow();
    await startWorking(app, page);

    await typeHook(page, "PreToolUse", QUESTION);

    const glyph = glyphOf(sessionRow(page, TITLE));
    await expect(glyph).toHaveAccessibleName("Needs input");
    await expect(headerGlyph(page)).toHaveAccessibleName("Needs input");
    await expect(taskNeedsYou(page, TITLE)).toBeVisible();
    await expect(glyph).toHaveCSS(
      "color",
      await tokenColor(page, "var(--warning)"),
    );

    await showTaskView(page, TITLE);

    const row = sessionRow(page, TITLE);
    await expect(row).toHaveAttribute("aria-selected", "false");
    await expect(row).toHaveAttribute("data-raised", "true");
    await expect(row).toHaveCSS(
      "color",
      await tokenColor(page, "var(--sidebar-foreground)"),
    );
    await expect(sessionTitleLink(page)).toHaveCSS(
      "color",
      await tokenColor(page, "var(--foreground)"),
    );
  });
});

test("an elicitation asked by an MCP server shows Needs input", async () => {
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const page = await app.firstWindow();
    await startWorking(app, page);

    await typeHook(page, "Elicitation", { mcp_server_name: "github" });

    await expect(glyphOf(sessionRow(page, TITLE))).toHaveAccessibleName(
      "Needs input",
    );
    await expect(taskNeedsYou(page, TITLE)).toBeVisible();
  });
});

test("a reply that fails on an API error shows Failed in red while claude stays on", async () => {
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const page = await app.firstWindow();
    await startWorking(app, page);

    await typeHook(page, "StopFailure", { error: "rate_limit" });

    const glyph = glyphOf(sessionRow(page, TITLE));
    await expect(glyph).toHaveAccessibleName("Failed");
    await expect(headerGlyph(page)).toHaveAccessibleName("Failed");
    await expect(taskNeedsYou(page, TITLE)).toBeVisible();
    await expect(glyph).toHaveCSS(
      "color",
      await tokenColor(page, "var(--destructive)"),
    );
    await expect(taskNeedsYou(page, TITLE)).toHaveCSS(
      "background-color",
      await tokenColor(page, "var(--destructive)"),
    );
    await expect(sessionOffBar(page, SESSION_OFF)).toHaveCount(0);
  });
});

test("a session that announced its end is idle, and is not Failed when its claude then exits with an error", async () => {
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const page = await app.firstWindow();
    await startWorking(app, page);

    await typeHook(page, "SessionEnd", { reason: "logout" });

    await expect(glyphOf(sessionRow(page, TITLE))).toHaveCount(0);

    await typeCrash(page);

    await expect(sessionOffBar(page, SESSION_OFF)).toBeVisible();
    await expect(glyphOf(sessionRow(page, TITLE))).toHaveCount(0);
    await expect(taskNeedsYou(page, TITLE)).toHaveCount(0);
  });
});

test("a tool the user interrupts leaves the session idle", async () => {
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const page = await app.firstWindow();
    await startWorking(app, page);
    const tool = {
      tool_name: "Bash",
      tool_use_id: "tool-1",
      tool_input: { command: "sleep 60" },
    };
    await typeHook(page, "PreToolUse", tool);

    await typeHook(page, "PostToolUseFailure", {
      ...tool,
      error: "interrupted",
      is_interrupt: true,
    });

    await expect(glyphOf(sessionRow(page, TITLE))).toHaveCount(0);
    await expect(headerGlyph(page)).toHaveCount(0);
  });
});

test("an idle prompt ends the reply and never raises Needs input", async () => {
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const page = await app.firstWindow();
    await startWorking(app, page);

    await typeHook(page, "Notification", {
      notification_type: "idle_prompt",
      message: "Claude is waiting for your input",
    });

    await expect(glyphOf(sessionRow(page, TITLE))).toHaveCount(0);
    await expect(headerGlyph(page)).toHaveCount(0);
    await expect(taskNeedsYou(page, TITLE)).toHaveCount(0);
  });
});
