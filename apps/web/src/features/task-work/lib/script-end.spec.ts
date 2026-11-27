import type { ScriptRun, ScriptRunEnd } from "@repo/sdk";
import { expect, it } from "vitest";

import {
  scriptEndLine,
  scriptMessages,
  scriptPathLines,
} from "~/features/task-work/lib/script-end";

const END: ScriptRunEnd = {
  failure: "exit",
  exitCode: 1,
  signal: null,
  startedAt: "2026-11-15T10:00:00.000Z",
  endedAt: "2026-11-15T10:00:09.200Z",
  pathSeen: null,
};

function run(state: Partial<ScriptRun["state"]>): ScriptRun {
  return {
    taskId: "0190a4c0-0000-7000-8000-000000000001",
    script: "launch",
    repoName: "platform",
    worktree: "~/Verdikt/worktrees/platform/fix-the-login",
    file: ".verdikt/launch.sh",
    port: 4310,
    state: { status: "failed", question: null, end: null, ...state },
    lines: [],
    dropped: 0,
    next: 0,
  };
}

it("gives each script its own messages", () => {
  expect(scriptMessages("launch")).toEqual({
    declined: "SCRIPT.LAUNCH_DECLINED",
    failed: "SCRIPT.LAUNCH_FAILED",
  });
  expect(scriptMessages("teardown")).toEqual({
    declined: "SCRIPT.TEARDOWN_DECLINED",
    failed: "SCRIPT.TEARDOWN_FAILED",
  });
});

it("says the code a script exited with and how long it ran, the way the mockup does", () => {
  expect(scriptEndLine(run({ end: END }))).toBe(
    "launch.sh exited with code 1 after 9.2s",
  );
});

function endOf(end: Partial<ScriptRunEnd>): string | null {
  return scriptEndLine(run({ end: { ...END, exitCode: null, ...end } }));
}

it("says how a script ended when it did not exit by itself", () => {
  expect(endOf({ failure: "signal", signal: "SIGKILL" })).toBe(
    "launch.sh was ended by SIGKILL after 9.2s",
  );
  expect(endOf({ failure: "spawn", startedAt: null })).toBe(
    "launch.sh could not be started: the interpreter on its first line was not found",
  );
  expect(endOf({ failure: "prepare", startedAt: null })).toBe(
    "launch.sh could not be prepared to run",
  );
  expect(endOf({ failure: "unreadable", startedAt: null })).toBe(
    "launch.sh could not be read: it must be a regular file of at most 256 KB, in UTF-8",
  );
  expect(endOf({ failure: "interrupted" })).toBe(
    "launch.sh was cut short when Verdikt quit",
  );
  expect(endOf({ failure: "stopped" })).toBe("launch.sh was stopped");
});

it("says a script stopped before it could end when how it ended is incomplete", () => {
  expect(
    scriptEndLine(run({ end: { ...END, failure: "signal", startedAt: null } })),
  ).toBe("launch.sh stopped before it could end");
  expect(scriptEndLine(run({ end: { ...END, startedAt: null } }))).toBe(
    "launch.sh stopped before it could end",
  );
});

it("says a script never ran when the host knows nothing of a run on a ready worktree", () => {
  expect(scriptEndLine(run({ status: "idle", end: null }))).toBe(
    "launch.sh never ran: Verdikt quit before it could start",
  );
});

it("gives the PATH the script ran with whenever the host kept it, and nothing otherwise", () => {
  const kept = { ...END, exitCode: 3, pathSeen: "/usr/bin:/bin" };

  expect(scriptPathLines(run({ end: kept }))).toEqual([
    "PATH seen by launch.sh:",
    "/usr/bin:/bin",
  ]);
  expect(scriptPathLines(run({ end: END }))).toEqual([]);
  expect(scriptPathLines(run({ status: "passed", end: kept }))).toEqual([]);
});

it("says nothing for a run that did not fail", () => {
  expect(scriptEndLine(run({ status: "passed", end: END }))).toBeNull();
  expect(scriptEndLine(run({ end: null }))).toBeNull();
});
