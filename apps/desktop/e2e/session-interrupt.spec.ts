import type { ChildProcess } from "node:child_process";

import { expect, type Page, test } from "@playwright/test";
import { alive, hardKill, reportedArgv } from "@repo/host/test/process-probe";

import { fakeClaudeState } from "./fake-claude.js";
import { withApp } from "./launch-app.js";
import type { ScriptRepo } from "./script-tasks.js";
import { sessionRow } from "./session-screen.js";
import {
  askToQuit,
  glyphOf,
  headerGlyph,
  quitDialog,
  startHookedSession,
  typeHook,
} from "./session-status-screen.js";
import { expectTerminalText } from "./terminal-screen.js";

const TITLE = "Fix the login";
const STATUS_REPORTS = { env: { FAKE_AGENT_STATUS_PROBE: "1" } };
const LEAVES_WORKING_WITHIN_MS = 1000;
const QUIT_PROMPTLY_MS = 10_000;

const scratch: ScriptRepo[] = [];
const leftovers: number[] = [];

test.afterEach(() => {
  hardKill(leftovers.splice(0));
  for (const made of scratch.splice(0)) made.remove();
});

function hasExited(child: ChildProcess): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

function claudePids(): number[] {
  const pids = reportedArgv(fakeClaudeState()).map(({ pid }) => pid);
  leftovers.push(...pids);
  return pids;
}

async function startWorking(page: Page): Promise<void> {
  await typeHook(page, "UserPromptSubmit", { prompt: TITLE });
  await expect(glyphOf(sessionRow(page, TITLE))).toHaveAccessibleName(
    "Working",
  );
}

async function reportStatus(
  page: Page,
  report: { state: string; outcome: "sent" | "off" },
): Promise<void> {
  await page.keyboard.type(`status ${report.state}`);
  await page.keyboard.press("Enter");
  await expectTerminalText(page, `status:${report.state}:${report.outcome}`);
}

test("a reply the user interrupts leaves Working within a second, with no hook report, and quitting then asks nothing", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      scratch.push(await startHookedSession(app, page, TITLE));
      await expectTerminalText(page, "status-probe:answered");
      await startWorking(page);
      await expect(headerGlyph(page)).toHaveAccessibleName("Working");
      await page.keyboard.type("status idle");

      await page.keyboard.press("Enter");

      await expect(glyphOf(sessionRow(page, TITLE))).toHaveCount(0, {
        timeout: LEAVES_WORKING_WITHIN_MS,
      });
      await expect(headerGlyph(page)).toHaveCount(0);
      await expectTerminalText(page, "status:idle:sent");

      const claude = claudePids();
      const main = app.process();
      let asked = false;
      void quitDialog(page)
        .waitFor({ state: "visible", timeout: QUIT_PROMPTLY_MS })
        .then(() => {
          asked = true;
        })
        .catch(() => null);
      await askToQuit(app);
      await expect
        .poll(() => hasExited(main), { timeout: QUIT_PROMPTLY_MS })
        .toBe(true);
      expect(asked).toBe(false);
      await expect.poll(() => alive(claude)).toEqual([]);
    },
    STATUS_REPORTS,
  );
});

test("a session stays Working through the reports of a reply that goes on, and a done report with no end of reply ends it", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await app.firstWindow();
      scratch.push(await startHookedSession(app, page, TITLE));
      await expectTerminalText(page, "status-probe:answered");
      await startWorking(page);

      await reportStatus(page, { state: "working", outcome: "sent" });
      await page.keyboard.type("status-subagent a1b2");
      await page.keyboard.press("Enter");
      await expectTerminalText(page, "status:subagent:sent");
      await expect(glyphOf(sessionRow(page, TITLE))).toHaveAccessibleName(
        "Working",
      );

      await reportStatus(page, { state: "done", outcome: "sent" });

      await expect(glyphOf(sessionRow(page, TITLE))).toHaveCount(0);
    },
    STATUS_REPORTS,
  );
});

test("a claude that sends no probe keeps its session Working after an interruption, as before", async () => {
  await withApp(test.info().outputPath("user-data"), async (app) => {
    const page = await app.firstWindow();
    scratch.push(await startHookedSession(app, page, TITLE));
    await startWorking(page);

    await reportStatus(page, { state: "idle", outcome: "off" });

    await page.waitForTimeout(LEAVES_WORKING_WITHIN_MS);
    await expect(glyphOf(sessionRow(page, TITLE))).toHaveAccessibleName(
      "Working",
    );
  });
});
