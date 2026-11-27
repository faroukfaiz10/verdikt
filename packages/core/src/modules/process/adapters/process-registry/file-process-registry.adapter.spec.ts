import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { FileProcessRegistryAdapter } from "@repo/core/modules/process/adapters/process-registry/file-process-registry.adapter";
import type { ProcessRegistryState } from "@repo/core/modules/process/adapters/process-registry/process-registry.port";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const STATE: ProcessRegistryState = {
  bootTimeSeconds: 100,
  processes: [
    {
      id: "one",
      owner: { kind: "session", id: "session-1" },
      cwd: "/work/tree",
      tree: {
        root: { pid: 10, startedAtSeconds: 200 },
        members: [{ pid: 11, startedAtSeconds: 201 }],
      },
    },
  ],
  intents: [
    {
      id: "two",
      owner: { kind: "session", id: "session-2" },
      cwd: "/work/tree",
    },
  ],
  suspects: [
    { pid: 12, startedAtSeconds: 202, command: null, cwd: "/work/tree" },
  ],
};

describe("FileProcessRegistryAdapter", () => {
  let directory: string;
  let path: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "verdikt-registry-"));
    path = join(directory, "nested", "processes.json");
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it("reads back what it wrote and leaves no temporary file", () => {
    const registry = new FileProcessRegistryAdapter(path);

    registry.write(STATE);

    expect(registry.read()).toEqual({ state: STATE, problem: null });
    expect(readdirSync(join(directory, "nested"))).toEqual(["processes.json"]);
  });

  it("reads back a git command left on record, so a crash during one is cleaned up", () => {
    const registry = new FileProcessRegistryAdapter(path);
    const git: ProcessRegistryState = {
      ...STATE,
      processes: [
        {
          id: "two",
          owner: { kind: "git", id: "worktree add" },
          cwd: "/work/repo",
          tree: { root: { pid: 20, startedAtSeconds: 300 }, members: [] },
        },
      ],
    };

    registry.write(git);

    expect(registry.read()).toEqual({ state: git, problem: null });
  });

  it("reads back a file scan left on record, so a crash during one is cleaned up", () => {
    const registry = new FileProcessRegistryAdapter(path);
    const scan: ProcessRegistryState = {
      ...STATE,
      intents: [
        {
          id: "three",
          owner: { kind: "worktree-files", id: "task-1" },
          cwd: "/work/tree",
        },
      ],
    };

    registry.write(scan);

    expect(registry.read()).toEqual({ state: scan, problem: null });
  });

  it("reads a registry written before intents existed as one with no intent", () => {
    const { intents: _intents, ...before } = STATE;
    mkdirSync(join(directory, "nested"));
    writeFileSync(path, JSON.stringify({ version: 1, ...before }));

    expect(new FileProcessRegistryAdapter(path).read()).toEqual({
      state: { ...STATE, intents: [] },
      problem: null,
    });
  });

  it("treats a missing file as an empty registry, not a problem", () => {
    expect(new FileProcessRegistryAdapter(path).read()).toEqual({
      state: null,
      problem: null,
    });
  });

  it.each([
    ["not json", "{"],
    ["another shape", '{"version":1,"processes":"nope"}'],
    ["another version", '{"version":2}'],
  ])("reports %s as a problem", (_title, text) => {
    const registry = new FileProcessRegistryAdapter(path);
    registry.write(STATE);
    writeFileSync(path, text);

    const read = registry.read();

    expect(read.state).toBeNull();
    expect(read.problem).not.toBeNull();
  });

  it.each([
    ["not json", "{"],
    ["another shape", '{"version":1,"processes":"nope"}'],
    ["another version", '{"version":2,"processes":[{"id":"future"}]}'],
  ])("sets %s aside before the next write can replace it", (_title, text) => {
    const registry = new FileProcessRegistryAdapter(path);
    registry.write(STATE);
    writeFileSync(path, text);

    registry.read();
    registry.write(STATE);

    expect(readFileSync(`${path}.unreadable`, "utf8")).toBe(text);
    expect(registry.read()).toEqual({ state: STATE, problem: null });
  });

  it("sets aside a registry it has no right to read", () => {
    const registry = new FileProcessRegistryAdapter(path);
    registry.write(STATE);
    writeFileSync(path, "{");
    chmodSync(path, 0o000);

    const read = registry.read();
    registry.write(STATE);

    expect(read.problem).not.toBeNull();
    chmodSync(`${path}.unreadable`, 0o600);
    expect(readFileSync(`${path}.unreadable`, "utf8")).toBe("{");
  });

  it("sets nothing aside for a registry it can read, or a missing one", () => {
    const registry = new FileProcessRegistryAdapter(path);

    registry.read();
    registry.write(STATE);
    registry.read();

    expect(readdirSync(join(directory, "nested"))).toEqual(["processes.json"]);
  });

  it.each([
    ["not json", "{"],
    ["another version", '{"version":2}'],
  ])("still reports %s when it cannot be set aside", (_title, text) => {
    const registry = new FileProcessRegistryAdapter(path);
    registry.write(STATE);
    writeFileSync(path, text);
    mkdirSync(`${path}.unreadable`);

    const read = registry.read();

    expect(read.state).toBeNull();
    expect(read.problem).not.toBeNull();
  });
});

describe("FileProcessRegistryAdapter on a registry it cannot trust", () => {
  let directory: string;
  let path: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "verdikt-registry-"));
    path = join(directory, "processes.json");
  });

  afterEach(() => {
    chmodSync(directory, 0o755);
    rmSync(directory, { recursive: true, force: true });
  });

  it("reports a file it cannot read as a problem, not as an empty registry", () => {
    mkdirSync(path);

    const read = new FileProcessRegistryAdapter(path).read();

    expect(read.state).toBeNull();
    expect(read.problem).toContain("EISDIR");
  });

  it("names the version when the only fault is another version", () => {
    writeFileSync(path, JSON.stringify({ version: 2, ...STATE }));

    const read = new FileProcessRegistryAdapter(path).read();

    expect(read.state).toBeNull();
    expect(read.problem).toContain("version");
  });

  it.each([0, -1])(
    "refuses the pid %i, which would signal a whole group",
    (pid) => {
      const [process] = STATE.processes;
      writeFileSync(
        path,
        JSON.stringify({
          version: 1,
          ...STATE,
          processes: [
            {
              ...process,
              tree: { root: { pid, startedAtSeconds: 200 }, members: [] },
            },
          ],
        }),
      );

      const read = new FileProcessRegistryAdapter(path).read();

      expect(read.state).toBeNull();
      expect(read.problem).toContain("pid");
    },
  );

  it("keeps the previous state when it cannot create the temporary file", () => {
    const registry = new FileProcessRegistryAdapter(path);
    registry.write(STATE);
    const previous = readFileSync(path, "utf8");
    chmodSync(directory, 0o500);

    expect(() => registry.write({ ...STATE, processes: [] })).toThrow("EACCES");

    expect(readFileSync(path, "utf8")).toBe(previous);
    expect(registry.read()).toEqual({ state: STATE, problem: null });
  });
});
