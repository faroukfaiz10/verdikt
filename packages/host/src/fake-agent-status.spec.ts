import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { fakeAgent } from "@repo/host/test/process-probe";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const TEST_TIMEOUT_MS = 15_000;
const PROBE = "\u001B[>0q\u001B[?u\u001B]7501;?\u0007\u001B[c";
const ANSWER =
  "\u001B]7501;?:states=idle,working,done,blocked,error:kinds=permission,question,auth\u001B\\";
const DEVICE_ATTRIBUTES = "\u001B[?1;2c";

type Agent = { child: ChildProcess; output: () => string };

let directory: string;
let agents: ChildProcess[];

beforeEach(() => {
  directory = realpathSync(mkdtempSync(join(tmpdir(), "verdikt-status-")));
  agents = [];
});

afterEach(() => {
  for (const child of agents) child.kill("SIGKILL");
  rmSync(directory, { recursive: true, force: true });
});

function startAgent(env: Record<string, string> = {}): Agent {
  const child = spawn(
    process.execPath,
    [fakeAgent, "pty", join(directory, "agents.log")],
    {
      cwd: directory,
      env: {
        ...process.env,
        HOME: directory,
        FAKE_AGENT_MODE: "echo",
        ...env,
      },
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

async function probing(): Promise<Agent> {
  const agent = startAgent({ FAKE_AGENT_STATUS_PROBE: "1" });
  await vi.waitFor(() => {
    expect(agent.output()).toContain(PROBE);
  });
  return agent;
}

it(
  "probes as claude does, and reports its state once the answer came before the device attributes",
  async () => {
    const agent = await probing();

    agent.child.stdin?.write(ANSWER);
    agent.child.stdin?.write(DEVICE_ATTRIBUTES);
    await vi.waitFor(() => {
      expect(agent.output()).toContain("status-probe:answered\r\n");
    });
    agent.child.stdin?.write("status idle\n");

    await vi.waitFor(() => {
      expect(agent.output()).toContain(
        "\u001B]7501;state=idle:app=claude-code\u0007status:idle:sent\r\n",
      );
    });
  },
  TEST_TIMEOUT_MS,
);

it(
  "reports nothing for the whole run when the answer came after the device attributes",
  async () => {
    const agent = await probing();

    agent.child.stdin?.write(DEVICE_ATTRIBUTES);
    await vi.waitFor(() => {
      expect(agent.output()).toContain("status-probe:unanswered\r\n");
    });
    agent.child.stdin?.write(`${ANSWER}\n`);
    await vi.waitFor(() => {
      expect(agent.output()).toContain("echo:");
    });
    agent.child.stdin?.write("status idle\n");

    await vi.waitFor(() => {
      expect(agent.output()).toContain("status:idle:off\r\n");
    });
    expect(agent.output()).not.toContain("state=idle");
  },
  TEST_TIMEOUT_MS,
);

it(
  "reports nothing when no answer comes at all",
  async () => {
    const agent = await probing();

    await vi.waitFor(
      () => {
        expect(agent.output()).toContain("status-probe:unanswered\r\n");
      },
      { timeout: 5000 },
    );
  },
  TEST_TIMEOUT_MS,
);

it(
  "reports a subagent under its id, then clears it",
  async () => {
    const agent = await probing();
    agent.child.stdin?.write(ANSWER);
    agent.child.stdin?.write(DEVICE_ATTRIBUTES);
    await vi.waitFor(() => {
      expect(agent.output()).toContain("status-probe:answered\r\n");
    });

    agent.child.stdin?.write("status-subagent a1b2\n");

    await vi.waitFor(() => {
      expect(agent.output()).toContain(
        "\u001B]7501;state=working:app=claude-code:id=a1b2:title=RXhwbG9yZQ==\u0007\u001B]7501;state=clear:id=a1b2\u0007status:subagent:sent\r\n",
      );
    });
  },
  TEST_TIMEOUT_MS,
);

it(
  "sends no probe unless it is asked to, as a claude older than the reports",
  async () => {
    const agent = startAgent();

    agent.child.stdin?.write("status idle\n");

    await vi.waitFor(() => {
      expect(agent.output()).toContain("status:idle:off\r\n");
    });
    expect(agent.output()).not.toContain("\u001B]7501");
  },
  TEST_TIMEOUT_MS,
);
