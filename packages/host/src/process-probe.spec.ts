import { spawn } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  fakeAgent,
  reportedAgents,
  reportedArgv,
} from "@repo/host/test/process-probe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TEST_TIMEOUT_MS = 15_000;

describe("the fake claude's log", () => {
  let directory: string;

  beforeEach(() => {
    directory = realpathSync(mkdtempSync(join(tmpdir(), "verdikt-argv-")));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it(
    "tells the arguments and the folder the fake claude started with, apart from the agents it reports",
    async () => {
      const stateFile = join(directory, "agents.log");
      const args = ["--session-id", "4b1f6c1e", "--", "-p starts with a dash"];
      const child = spawn(
        process.execPath,
        [fakeAgent, "pty", stateFile, ...args],
        { cwd: directory, stdio: ["pipe", "ignore", "ignore"] },
      );
      const exited = new Promise((resolve) => child.once("exit", resolve));
      try {
        await vi.waitFor(
          () => {
            expect(reportedArgv(stateFile)).toEqual([
              { pid: child.pid, args, cwd: directory },
            ]);
          },
          { timeout: TEST_TIMEOUT_MS },
        );
        expect(reportedAgents(stateFile)).toEqual([
          { name: "pty", pid: child.pid },
        ]);
      } finally {
        child.kill("SIGKILL");
        await exited;
      }
    },
    TEST_TIMEOUT_MS,
  );

  it("reads nothing from a log that does not exist", () => {
    expect(reportedArgv(join(directory, "missing.log"))).toEqual([]);
  });
});
