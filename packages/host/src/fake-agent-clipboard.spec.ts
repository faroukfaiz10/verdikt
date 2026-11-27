import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { fakeAgent } from "@repo/host/test/process-probe";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const TEST_TIMEOUT_MS = 15_000;
const QUERY = "\u001B]52;c;?\u0007";

type Agent = { child: ChildProcess; output: () => string };

let directory: string;
let agents: ChildProcess[];

beforeEach(() => {
  directory = realpathSync(mkdtempSync(join(tmpdir(), "verdikt-clipboard-")));
  agents = [];
});

afterEach(() => {
  for (const child of agents) child.kill("SIGKILL");
  rmSync(directory, { recursive: true, force: true });
});

function startAgent(): Agent {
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
  "copies each word as its own OSC 52 sequence, all in one write",
  async () => {
    const agent = startAgent();

    agent.child.stdin?.write("copy hello a b\n");

    await vi.waitFor(() => {
      expect(agent.output()).toContain("copied:3\r\n");
    });
    expect(agent.output()).toContain(
      "\u001B]52;c;aGVsbG8=\u0007\u001B]52;c;YQ==\u0007\u001B]52;c;Yg==\u0007copied:3\r\n",
    );
  },
  TEST_TIMEOUT_MS,
);

it(
  "asks for the clipboard, and says no answer came",
  async () => {
    const agent = startAgent();

    agent.child.stdin?.write("read-clipboard\n");

    await vi.waitFor(() => {
      expect(agent.output()).toContain("clipboard-answer:none\r\n");
    });
    expect(agent.output()).toContain(QUERY);
  },
  TEST_TIMEOUT_MS,
);

it(
  "shows an answer that comes without an end of line, then reads lines again",
  async () => {
    const agent = startAgent();
    agent.child.stdin?.write("read-clipboard\n");
    await vi.waitFor(() => {
      expect(agent.output()).toContain(QUERY);
    });

    agent.child.stdin?.write("\u001B]52;c;aGk=\u0007");

    await vi.waitFor(() => {
      expect(agent.output()).toContain(
        'clipboard-answer:"\\u001b]52;c;aGk=\\u0007"\r\n',
      );
    });
    agent.child.stdin?.write("after\n");
    await vi.waitFor(() => {
      expect(agent.output()).toContain("echo:after\r\n");
    });
  },
  TEST_TIMEOUT_MS,
);
