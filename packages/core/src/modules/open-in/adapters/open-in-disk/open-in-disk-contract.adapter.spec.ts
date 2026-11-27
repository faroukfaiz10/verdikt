import {
  mkdir,
  mkdtemp,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

import {
  IN_MEMORY_OPEN_IN_HOME,
  InMemoryOpenInDiskAdapter,
} from "@repo/core/modules/open-in/adapters/open-in-disk/in-memory-open-in-disk.adapter";
import { NodeOpenInDiskAdapter } from "@repo/core/modules/open-in/adapters/open-in-disk/node-open-in-disk.adapter";
import type { OpenInDiskPort } from "@repo/core/modules/open-in/adapters/open-in-disk/open-in-disk.port";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

interface Disk {
  port: OpenInDiskPort;
  root: string;
  home: string;
  folder: (path: string) => Promise<void>;
  file: (path: string) => Promise<void>;
  link: (path: string, target: string) => Promise<void>;
  close: () => Promise<void>;
}

async function realDisk(): Promise<Disk> {
  const root = await realpath(
    await mkdtemp(join(tmpdir(), "verdikt-open-in-disk-")),
  );
  return {
    port: new NodeOpenInDiskAdapter(),
    root,
    home: homedir(),
    folder: async (path) => {
      await mkdir(path, { recursive: true });
    },
    file: (path) => writeFile(path, "text\n"),
    link: (path, target) => symlink(target, path),
    close: () => rm(root, { recursive: true, force: true }),
  };
}

function memoryDisk(): Promise<Disk> {
  const port = new InMemoryOpenInDiskAdapter();
  const root = "/fake/root";
  port.addFolder(root);
  return Promise.resolve({
    port,
    root,
    home: IN_MEMORY_OPEN_IN_HOME,
    folder: (path) => {
      port.addFolder(path);
      return Promise.resolve();
    },
    file: (path) => {
      port.addFile(path);
      return Promise.resolve();
    },
    link: (path, target) => {
      port.addLink(path, target);
      return Promise.resolve();
    },
    close: () => Promise.resolve(),
  });
}

describe.each([
  ["NodeOpenInDiskAdapter", realDisk],
  ["InMemoryOpenInDiskAdapter", memoryDisk],
])("%s keeps the open-in disk port's contract", (_name, open) => {
  let disk: Disk;

  beforeEach(async () => {
    disk = await open();
  });

  afterEach(async () => {
    await disk.close();
  });

  it("resolves a folder", async () => {
    const path = join(disk.root, "worktree");
    await disk.folder(path);

    await expect(disk.port.resolve(path)).resolves.toEqual({
      real: path,
      kind: "directory",
    });
  });

  it("resolves a file", async () => {
    const path = join(disk.root, "notes.md");
    await disk.file(path);

    await expect(disk.port.resolve(path)).resolves.toEqual({
      real: path,
      kind: "file",
    });
  });

  it("answers null for a path that does not exist", async () => {
    await expect(
      disk.port.resolve(join(disk.root, "missing.md")),
    ).resolves.toBeNull();
  });

  it("follows a symbolic link to where it leads", async () => {
    const target = join(disk.root, "elsewhere.md");
    const path = join(disk.root, "link.md");
    await disk.file(target);
    await disk.link(path, target);

    await expect(disk.port.resolve(path)).resolves.toEqual({
      real: target,
      kind: "file",
    });
  });

  it("shows a path under the home folder from ~, and any other as it is", () => {
    expect(disk.port.shown(join(disk.home, "Verdikt", "fix-login"))).toBe(
      "~/Verdikt/fix-login",
    );
    expect(disk.port.shown(disk.home)).toBe("~");
    expect(disk.port.shown("/opt/elsewhere")).toBe("/opt/elsewhere");
  });
});
