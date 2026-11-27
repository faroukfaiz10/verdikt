import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type {
  ClaudeModelListStorePort,
  KeptModelList,
} from "@repo/core/modules/claude-code/adapters/claude-model-list-store/claude-model-list-store.port";
import {
  FileClaudeModelListStoreAdapter,
  MODEL_LIST_FILE_LIMIT_BYTES,
} from "@repo/core/modules/claude-code/adapters/claude-model-list-store/file-claude-model-list-store.adapter";
import { InMemoryClaudeModelListStoreAdapter } from "@repo/core/modules/claude-code/adapters/claude-model-list-store/in-memory-claude-model-list-store.adapter";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const FILE = "claude-models.json";

const KEPT: KeptModelList = {
  readAt: new Date("2026-11-16T18:00:00.000Z"),
  claude: { path: "/opt/homebrew/bin/claude", version: "2.1.325" },
  listing: {
    defaultModel: "opus",
    own: { theme: "custom:mine", hooksOff: true },
    models: [
      {
        value: "opus",
        displayName: "Opus",
        description: "For complex tasks",
        effortLevels: ["low", "medium", "high", "xhigh", "max"],
        supportsFastMode: true,
        disabled: false,
        resolvedModel: null,
      },
      {
        value: "claude-sonnet-4-6",
        displayName: "Sonnet 4.6",
        description: null,
        effortLevels: [],
        supportsFastMode: false,
        disabled: true,
        resolvedModel: null,
      },
    ],
  },
};

const LATER: KeptModelList = {
  readAt: new Date("2026-11-16T19:00:00.000Z"),
  claude: { path: "/opt/homebrew/bin/claude", version: "2.1.326" },
  listing: { defaultModel: null, own: null, models: [] },
};

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "verdikt-claude-models-"));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

function onDisk(): ClaudeModelListStorePort {
  return new FileClaudeModelListStoreAdapter({ path: join(directory, FILE) });
}

function inMemory(): ClaudeModelListStorePort {
  return new InMemoryClaudeModelListStoreAdapter();
}

describe.each([
  { name: "FileClaudeModelListStoreAdapter", create: onDisk },
  { name: "InMemoryClaudeModelListStoreAdapter", create: inMemory },
])("$name keeps the model list store port's contract", ({ create }) => {
  it("reads nothing before a list is written", async () => {
    await expect(create().read()).resolves.toBeNull();
  });

  it("reads back the list it keeps", async () => {
    const store = create();

    await store.write(KEPT);

    await expect(store.read()).resolves.toEqual(KEPT);
  });

  it("keeps the second of two lists written in a row", async () => {
    const store = create();

    await Promise.all([store.write(KEPT), store.write(LATER)]);

    await expect(store.read()).resolves.toEqual(LATER);
  });

  it("reads nothing once cleared", async () => {
    const store = create();
    await store.write(KEPT);

    await store.clear();

    await expect(store.read()).resolves.toBeNull();
  });

  it("clears a store that keeps nothing", async () => {
    const store = create();

    await store.clear();

    await expect(store.read()).resolves.toBeNull();
  });
});

function path(): string {
  return join(directory, FILE);
}

describe("FileClaudeModelListStoreAdapter", () => {
  it("keeps the list beside app.db for the next launch, and no temporary file", async () => {
    await onDisk().write(KEPT);

    await expect(onDisk().read()).resolves.toEqual(KEPT);
    await expect(readdir(directory)).resolves.toEqual([FILE]);
  });

  it("writes the file version 1, in the shape the design names", async () => {
    await onDisk().write(KEPT);

    expect(JSON.parse(await readFile(path(), "utf8"))).toEqual({
      version: 1,
      readAt: "2026-11-16T18:00:00.000Z",
      claude: { path: "/opt/homebrew/bin/claude", version: "2.1.325" },
      defaultModel: "opus",
      own: { theme: "custom:mine", hooksOff: true },
      models: KEPT.listing.models,
    });
  });

  it("reads a file written before the user's own settings were kept, knowing nothing of them", async () => {
    await writeFile(
      path(),
      JSON.stringify({
        version: 1,
        readAt: "2026-11-16T18:00:00.000Z",
        claude: KEPT.claude,
        defaultModel: "opus",
        models: [],
      }),
    );

    await expect(onDisk().read()).resolves.toEqual({
      readAt: KEPT.readAt,
      claude: KEPT.claude,
      listing: { defaultModel: "opus", own: null, models: [] },
    });
  });

  it("creates its folder when it is missing", async () => {
    const store = new FileClaudeModelListStoreAdapter({
      path: join(directory, "nested", FILE),
    });

    await store.write(KEPT);

    await expect(store.read()).resolves.toEqual(KEPT);
  });

  it.each([
    { name: "not JSON", text: "{ not json" },
    {
      name: "of another version",
      text: JSON.stringify({ version: 2, readAt: "2026-11-16T18:00:00.000Z" }),
    },
    {
      name: "of an unknown shape",
      text: JSON.stringify({ version: 1, models: "opus" }),
    },
    {
      name: "larger than 256 KiB",
      text: JSON.stringify({
        version: 1,
        readAt: "2026-11-16T18:00:00.000Z",
        claude: KEPT.claude,
        defaultModel: null,
        models: [],
        padding: "x".repeat(MODEL_LIST_FILE_LIMIT_BYTES),
      }),
    },
  ])("reads a file $name as nothing, then writes over it", async ({ text }) => {
    await writeFile(path(), text);
    const store = onDisk();

    await expect(store.read()).resolves.toBeNull();
    await store.write(KEPT);

    await expect(store.read()).resolves.toEqual(KEPT);
  });

  it("removes the file when cleared", async () => {
    const store = onDisk();
    await store.write(KEPT);

    await store.clear();

    await expect(readdir(directory)).resolves.toEqual([]);
  });

  it("refuses a write it cannot finish, and writes the next one", async () => {
    await writeFile(join(directory, "blocked"), "a file, not a folder");
    const blocked = new FileClaudeModelListStoreAdapter({
      path: join(directory, "blocked", FILE),
    });

    await expect(blocked.write(KEPT)).rejects.toThrow(/ENOTDIR|EEXIST/u);
    await rm(join(directory, "blocked"));
    await blocked.write(KEPT);

    await expect(blocked.read()).resolves.toEqual(KEPT);
  });
});
