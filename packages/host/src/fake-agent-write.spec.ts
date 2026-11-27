import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { fakeAgent } from "@repo/host/test/process-probe";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const TEST_TIMEOUT_MS = 15_000;

let directory: string;
let agents: ChildProcess[];

beforeEach(() => {
  directory = realpathSync(mkdtempSync(join(tmpdir(), "verdikt-write-")));
  agents = [];
});

afterEach(() => {
  for (const child of agents) child.kill("SIGKILL");
  rmSync(directory, { recursive: true, force: true });
});

function startAgent() {
  const child = spawn(
    process.execPath,
    [fakeAgent, "pty", join(directory, "agents.log")],
    {
      cwd: directory,
      env: { ...process.env, HOME: directory, FAKE_AGENT_MODE: "echo" },
      stdio: ["pipe", "pipe", "ignore"],
    },
  );
  agents.push(child);
  let output = "";
  child.stdout?.setEncoding("utf8");
  child.stdout?.on("data", (chunk: string) => {
    output += chunk;
  });
  return { child, output: () => output };
}

it(
  "writes a small .md under its folder, making the folders it needs",
  async () => {
    const agent = startAgent();

    agent.child.stdin?.write("write notes/plan.md\n");

    await vi.waitFor(() => {
      expect(agent.output()).toContain("written:notes/plan.md\r\n");
    });
    expect(readFileSync(join(directory, "notes/plan.md"), "utf8")).toBe(
      "# plan.md\n\nWritten by the fake agent.\n",
    );
  },
  TEST_TIMEOUT_MS,
);

it(
  "echoes a write without a path, like any other line",
  async () => {
    const agent = startAgent();

    agent.child.stdin?.write("write\n");

    await vi.waitFor(() => {
      expect(agent.output()).toContain("echo:write\r\n");
    });
  },
  TEST_TIMEOUT_MS,
);
