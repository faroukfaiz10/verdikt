import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { FileProcessRegistryAdapter } from "@repo/core/modules/process/adapters/process-registry/file-process-registry.adapter";
import { InMemoryProcessRegistryAdapter } from "@repo/core/modules/process/adapters/process-registry/in-memory-process-registry.adapter";
import type {
  ProcessRegistryPort,
  ProcessRegistryState,
} from "@repo/core/modules/process/adapters/process-registry/process-registry.port";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const STATE: ProcessRegistryState = {
  bootTimeSeconds: 100,
  processes: [
    {
      id: "one",
      owner: { kind: "worktree", id: "worktree-1" },
      cwd: "/work/tree",
      tree: {
        root: { pid: 10, startedAtSeconds: 200 },
        members: [{ pid: 11, startedAtSeconds: 201 }],
      },
    },
    {
      id: "two",
      owner: { kind: "terminal", id: "terminal-1" },
      cwd: "/home/me",
      tree: { root: { pid: 20, startedAtSeconds: 210 }, members: [] },
    },
  ],
  intents: [
    {
      id: "three",
      owner: { kind: "session", id: "session-1" },
      cwd: "/work/tree",
    },
  ],
  suspects: [
    { pid: 12, startedAtSeconds: 202, command: "node", cwd: "/work/tree" },
  ],
};

describe.each([
  [
    "FileProcessRegistryAdapter",
    (directory: string): ProcessRegistryPort =>
      new FileProcessRegistryAdapter(join(directory, "processes.json")),
  ],
  [
    "InMemoryProcessRegistryAdapter",
    (): ProcessRegistryPort => new InMemoryProcessRegistryAdapter(),
  ],
])("%s keeps the registry port's contract", (_name, create) => {
  let directory: string;
  let registry: ProcessRegistryPort;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "verdikt-registry-contract-"));
    registry = create(directory);
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it("reads nothing, without a problem, before the first write", () => {
    expect(registry.read()).toEqual({ state: null, problem: null });
  });

  it("reads back the last state written", () => {
    registry.write({ ...STATE, processes: [] });
    registry.write(STATE);

    expect(registry.read()).toEqual({ state: STATE, problem: null });
  });

  it("reads back a process the Open in list owns", () => {
    const state: ProcessRegistryState = {
      bootTimeSeconds: 100,
      processes: [
        {
          id: "detection",
          owner: { kind: "open-in", id: "detected-apps" },
          cwd: "/",
          tree: { root: { pid: 30, startedAtSeconds: 220 }, members: [] },
        },
      ],
      intents: [],
      suspects: [],
    };

    registry.write(state);

    expect(registry.read()).toEqual({ state, problem: null });
  });
});
