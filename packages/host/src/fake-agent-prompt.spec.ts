import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { fakeAgent } from "@repo/host/test/process-probe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_PROMPT, promptStep } from "../test/fake-agent-prompt.mts";

const START = "\u001B[200~";
const END = "\u001B[201~";
const TEST_TIMEOUT_MS = 15_000;

describe("the fake agent's prompt", () => {
  it("keeps a pasted frame of several lines whole, without submitting it", () => {
    const step = promptStep(
      EMPTY_PROMPT,
      `${START}first line\r\nsecond line\rthird${END}`,
    );

    expect(step.pasted).toEqual(["first line\r\nsecond line\rthird"]);
    expect(step.submitted).toEqual([]);
    expect(step.output).toBe("pasted:29\r\n");
    expect(step.state).toEqual({
      buffer: "first line\r\nsecond line\rthird",
      pasting: null,
    });
  });

  it("holds a frame cut between two chunks, even inside its closing marker", () => {
    const first = promptStep(EMPTY_PROMPT, `${START}one\r\ntw`);
    const second = promptStep(first.state, "o\u001B[20");
    const third = promptStep(second.state, "1~");

    expect(first.pasted).toEqual([]);
    expect(first.submitted).toEqual([]);
    expect(first.output).toBe("");
    expect(second.pasted).toEqual([]);
    expect(third.pasted).toEqual(["one\r\ntwo"]);
    expect(third.state).toEqual({ buffer: "one\r\ntwo", pasting: null });
  });

  it("adds two frames in a row and the keys typed around them to one buffer", () => {
    const step = promptStep(
      EMPTY_PROMPT,
      `look ${START}a${END}${START}bc${END} please`,
    );

    expect(step.pasted).toEqual(["a", "bc"]);
    expect(step.output).toBe("look pasted:1\r\npasted:2\r\n please");
    expect(step.state).toEqual({ buffer: "look abc please", pasting: null });
  });

  it("submits the typed and pasted text on a carriage return, then starts empty", () => {
    const pasted = promptStep(EMPTY_PROMPT, `fix ${START}line 1\nline 2${END}`);
    const entered = promptStep(pasted.state, "\r");
    const next = promptStep(entered.state, "hook Stop\r\n");

    expect(pasted.submitted).toEqual([]);
    expect(entered.submitted).toEqual(["fix line 1\nline 2"]);
    expect(entered.output).toBe("\r\n");
    expect(entered.state).toEqual(EMPTY_PROMPT);
    expect(next.submitted).toEqual(["hook Stop"]);
  });

  it("erases the last typed key on backspace", () => {
    const step = promptStep(EMPTY_PROMPT, "abc\u007F");

    expect(step.output).toBe("abc\b \b");
    expect(step.state.buffer).toBe("ab");
  });
});

describe("the fake agent's prompt command, by pipes", () => {
  let directory: string;
  let agents: ChildProcess[];

  beforeEach(() => {
    directory = realpathSync(mkdtempSync(join(tmpdir(), "verdikt-prompt-")));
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

  function pastedEntries(): unknown[] {
    return readFileSync(join(directory, "agents.log"), "utf8")
      .split("\n")
      .filter((line) => line !== "")
      .map((line): unknown => JSON.parse(line))
      .filter((entry) => Reflect.get(Object(entry), "name") === "pasted");
  }

  it(
    "turns bracketed paste on, records a paste without submitting it, and still runs a command typed after",
    async () => {
      const agent = startAgent();

      agent.child.stdin?.write("prompt\n");
      await vi.waitFor(() => {
        expect(agent.output()).toContain("\u001B[?2004hprompt:on\r\n");
      });
      agent.child.stdin?.write(`${START}line 1\nline 2${END}`);
      await vi.waitFor(() => {
        expect(agent.output()).toContain("pasted:13\r\n");
      });

      expect(pastedEntries()).toEqual([
        { name: "pasted", pid: agent.child.pid, text: "line 1\nline 2" },
      ]);
      expect(agent.output()).not.toContain("echo:");

      agent.child.stdin?.write("\rhook Stop\r");
      await vi.waitFor(() => {
        expect(agent.output()).toContain("hooked:Stop:none");
      });
      expect(agent.output()).toContain("echo:line 1\nline 2\r\n");
    },
    TEST_TIMEOUT_MS,
  );
});
