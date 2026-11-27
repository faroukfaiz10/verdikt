import { mkdtemp, readdir, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { InMemorySharedFolderDiskAdapter } from "@repo/core/modules/worktree/adapters/shared-folder-disk/in-memory-shared-folder-disk.adapter";
import { NodeSharedFolderDiskAdapter } from "@repo/core/modules/worktree/adapters/shared-folder-disk/node-shared-folder-disk.adapter";
import type {
  SharedFolderContent,
  SharedFolderDiskPort,
} from "@repo/core/modules/worktree/adapters/shared-folder-disk/shared-folder-disk.port";
import { SharedFolderPathDomainService } from "@repo/core/modules/worktree/domain/services/shared-folder-path/shared-folder-path.domain-service";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const FOLDER = "0193f5a0-7c1e-7a00-8000-000000000001";

interface Disk {
  port: SharedFolderDiskPort;
  worktreePath: string;
  shown: () => Promise<Record<string, string>>;
  close: () => Promise<void>;
}

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

async function walk(
  root: string,
  relative: string,
): Promise<Record<string, string>> {
  const entries = await readdir(join(root, relative), { withFileTypes: true });
  const shown: Record<string, string> = {};
  for (const entry of entries) {
    const path = relative === "" ? entry.name : `${relative}/${entry.name}`;
    if (entry.isDirectory()) {
      shown[`${path}/`] = "";
      Object.assign(shown, await walk(root, path));
    } else {
      shown[path] = await readFile(join(root, path), "utf8");
    }
  }
  return shown;
}

async function nodeDisk(): Promise<Disk> {
  const worktreePath = await realpath(
    await mkdtemp(join(tmpdir(), "verdikt-shared-folder-")),
  );
  return {
    port: new NodeSharedFolderDiskAdapter(new SharedFolderPathDomainService()),
    worktreePath,
    shown: () =>
      walk(join(worktreePath, ".verdikt", "shared"), "").catch(() => ({})),
    close: () => rm(worktreePath, { recursive: true, force: true }),
  };
}

function memoryDisk(): Promise<Disk> {
  const port = new InMemorySharedFolderDiskAdapter(
    new SharedFolderPathDomainService(),
  );
  const worktreePath = "/worktrees/platform/swift-otter";
  return Promise.resolve({
    port,
    worktreePath,
    shown: () => Promise.resolve(port.shown(worktreePath)),
    close: () => Promise.resolve(),
  });
}

function content(
  files: Record<string, string>,
  kept: string[] = [],
): SharedFolderContent {
  return {
    folder: FOLDER,
    files: Object.entries(files).map(([path, text]) => ({
      path,
      content: bytesOf(text),
    })),
    kept,
  };
}

describe.each([
  { name: "NodeSharedFolderDiskAdapter", make: nodeDisk },
  { name: "InMemorySharedFolderDiskAdapter", make: memoryDisk },
])("$name keeps the shared folder disk's contract", ({ make }) => {
  let disk: Disk;

  beforeEach(async () => {
    disk = await make();
  });

  afterEach(async () => {
    await disk.close();
  });

  it("writes the copies under the folder, and a .gitignore that ignores the whole shared folder", async () => {
    await expect(
      disk.port.write({
        worktreePath: disk.worktreePath,
        content: content({
          "plan.md": "# Plan",
          "repo/docs/notes.md": "# Notes",
        }),
      }),
    ).resolves.toEqual({ written: 2, removed: 0 });

    await expect(disk.shown()).resolves.toEqual({
      ".gitignore": "*\n",
      [`${FOLDER}/`]: "",
      [`${FOLDER}/plan.md`]: "# Plan",
      [`${FOLDER}/repo/`]: "",
      [`${FOLDER}/repo/docs/`]: "",
      [`${FOLDER}/repo/docs/notes.md`]: "# Notes",
    });
  });

  it("rewrites a copy that is already there", async () => {
    const write = (text: string) =>
      disk.port.write({
        worktreePath: disk.worktreePath,
        content: content({ "plan.md": text }),
      });
    await write("# Plan");

    await write("# Plan, second take");

    await expect(disk.shown()).resolves.toMatchObject({
      [`${FOLDER}/plan.md`]: "# Plan, second take",
    });
  });

  it("removes a copy whose document left, and the folders it leaves empty", async () => {
    await disk.port.write({
      worktreePath: disk.worktreePath,
      content: content({ "plan.md": "# Plan", "repo/docs/notes.md": "# N" }),
    });

    await expect(
      disk.port.write({
        worktreePath: disk.worktreePath,
        content: content({ "plan.md": "# Plan" }),
      }),
    ).resolves.toEqual({ written: 1, removed: 1 });

    await expect(disk.shown()).resolves.toEqual({
      ".gitignore": "*\n",
      [`${FOLDER}/`]: "",
      [`${FOLDER}/plan.md`]: "# Plan",
    });
  });

  it("leaves a kept copy as it is", async () => {
    await disk.port.write({
      worktreePath: disk.worktreePath,
      content: content({ "plan.md": "# Plan", "review.md": "# Review" }),
    });

    await disk.port.write({
      worktreePath: disk.worktreePath,
      content: content({ "plan.md": "# Plan 2" }, ["review.md"]),
    });

    await expect(disk.shown()).resolves.toMatchObject({
      [`${FOLDER}/plan.md`]: "# Plan 2",
      [`${FOLDER}/review.md`]: "# Review",
    });
  });

  it.each([
    { folder: FOLDER, path: "../escape.md" },
    { folder: FOLDER, path: "/etc/escape.md" },
    { folder: FOLDER, path: "repo//notes.md" },
    { folder: "..", path: "plan.md" },
    { folder: "a/b", path: "plan.md" },
    { folder: "", path: "plan.md" },
  ])(
    "refuses $path in folder '$folder' and writes nothing",
    async ({ folder, path }) => {
      await expect(
        disk.port.write({
          worktreePath: disk.worktreePath,
          content: {
            folder,
            files: [{ path, content: bytesOf("x") }],
            kept: [],
          },
        }),
      ).rejects.toThrow(/shared folder/u);

      await expect(disk.shown()).resolves.toEqual({});
    },
  );
});
