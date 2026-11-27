import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { NodeSharedFolderDiskAdapter } from "@repo/core/modules/worktree/adapters/shared-folder-disk/node-shared-folder-disk.adapter";
import type { SharedFolderContent } from "@repo/core/modules/worktree/adapters/shared-folder-disk/shared-folder-disk.port";
import { SharedFolderPathDomainService } from "@repo/core/modules/worktree/domain/services/shared-folder-path/shared-folder-path.domain-service";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const FOLDER = "0193f5a0-7c1e-7a00-8000-000000000001";

const PERMISSIONS = 0o777;

function content(files: Record<string, string>): SharedFolderContent {
  return {
    folder: FOLDER,
    files: Object.entries(files).map(([path, text]) => ({
      path,
      content: new TextEncoder().encode(text),
    })),
    kept: [],
  };
}

async function modeOf(path: string): Promise<number> {
  return (await stat(path)).mode & PERMISSIONS;
}

describe("NodeSharedFolderDiskAdapter", () => {
  const disk = new NodeSharedFolderDiskAdapter(
    new SharedFolderPathDomainService(),
  );
  let worktreePath: string;
  let folder: string;

  beforeEach(async () => {
    worktreePath = await realpath(
      await mkdtemp(join(tmpdir(), "verdikt-shared-folder-")),
    );
    folder = join(worktreePath, ".verdikt", "shared", FOLDER);
  });

  afterEach(async () => {
    await rm(worktreePath, { recursive: true, force: true });
  });

  it("writes the copies read only, in folders anyone can read", async () => {
    await disk.write({
      worktreePath,
      content: content({ "repo/docs/notes.md": "# Notes" }),
    });

    await expect(modeOf(join(folder, "repo/docs/notes.md"))).resolves.toBe(
      0o444,
    );
    await expect(modeOf(join(folder, "repo/docs"))).resolves.toBe(0o755);
    await expect(modeOf(folder)).resolves.toBe(0o755);
  });

  it("rewrites a read only copy", async () => {
    await disk.write({ worktreePath, content: content({ "plan.md": "one" }) });

    await disk.write({ worktreePath, content: content({ "plan.md": "two" }) });

    await expect(readFile(join(folder, "plan.md"), "utf8")).resolves.toBe(
      "two",
    );
    await expect(modeOf(join(folder, "plan.md"))).resolves.toBe(0o444);
  });

  it("keeps the .gitignore it finds", async () => {
    await mkdir(join(worktreePath, ".verdikt", "shared"), { recursive: true });
    await writeFile(
      join(worktreePath, ".verdikt", "shared", ".gitignore"),
      "x",
    );

    await disk.write({ worktreePath, content: content({ "plan.md": "# P" }) });

    await expect(
      readFile(join(worktreePath, ".verdikt", "shared", ".gitignore"), "utf8"),
    ).resolves.toBe("x");
  });

  it("cleans the leftovers of a write that stopped halfway", async () => {
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, "plan.md.0190a3c2.writing"), "half");

    await expect(
      disk.write({ worktreePath, content: content({ "plan.md": "# P" }) }),
    ).resolves.toEqual({ written: 1, removed: 0 });

    await expect(readdir(folder)).resolves.toEqual(["plan.md"]);
  });

  it("refuses a folder that a symbolic link sends out of the shared folder", async () => {
    const outside = await realpath(
      await mkdtemp(join(tmpdir(), "verdikt-outside-")),
    );
    await mkdir(folder, { recursive: true });
    await symlink(outside, join(folder, "repo"));

    await expect(
      disk.write({
        worktreePath,
        content: content({ "repo/notes.md": "# N" }),
      }),
    ).rejects.toThrow("leaves the shared folder");

    await expect(readdir(outside)).resolves.toEqual([]);
    await rm(outside, { recursive: true, force: true });
  });

  it("refuses a .verdikt/shared that a symbolic link sends elsewhere", async () => {
    const outside = await realpath(
      await mkdtemp(join(tmpdir(), "verdikt-outside-")),
    );
    await mkdir(join(worktreePath, ".verdikt"));
    await symlink(outside, join(worktreePath, ".verdikt", "shared"));

    await expect(
      disk.write({ worktreePath, content: content({ "plan.md": "# P" }) }),
    ).rejects.toThrow("leaves the shared folder");

    await expect(readdir(outside)).resolves.toEqual([]);
    await rm(outside, { recursive: true, force: true });
  });

  it("refuses a folder that a symbolic link sends elsewhere in the worktree", async () => {
    const source = join(worktreePath, "src");
    await mkdir(source);
    await mkdir(folder, { recursive: true });
    await symlink(source, join(folder, "repo"));

    await expect(
      disk.write({
        worktreePath,
        content: content({ "repo/notes.md": "# N" }),
      }),
    ).rejects.toThrow("leaves the shared folder");

    await expect(readdir(source)).resolves.toEqual([]);
  });

  it("refuses a shared folder that is a symbolic link to another one", async () => {
    const other = join(worktreePath, ".verdikt", "shared", "other");
    await mkdir(other, { recursive: true });
    await symlink(other, folder);

    await expect(
      disk.write({ worktreePath, content: content({ "plan.md": "# P" }) }),
    ).rejects.toThrow("leaves the shared folder");

    await expect(readdir(other)).resolves.toEqual([]);
  });

  it("writes into a worktree reached through a symbolic link", async () => {
    const link = `${worktreePath}-link`;
    await symlink(worktreePath, link);

    await disk.write({
      worktreePath: link,
      content: content({ "repo/docs/notes.md": "# Notes" }),
    });

    await expect(
      readFile(join(folder, "repo/docs/notes.md"), "utf8"),
    ).resolves.toBe("# Notes");
    await rm(link);
  });

  it("refuses a .verdikt that a symbolic link sends elsewhere", async () => {
    const outside = await realpath(
      await mkdtemp(join(tmpdir(), "verdikt-outside-")),
    );
    await symlink(outside, join(worktreePath, ".verdikt"));

    await expect(
      disk.write({ worktreePath, content: content({ "plan.md": "# P" }) }),
    ).rejects.toThrow("leaves the shared folder");

    await expect(readdir(outside)).resolves.toEqual([]);
    await rm(outside, { recursive: true, force: true });
  });
});
