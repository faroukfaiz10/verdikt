import { chmod, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { UntrackedLinesClient } from "@repo/core/modules/git/adapters/git/untracked-lines.client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const RUNS_AS_ROOT = process.getuid?.() === 0;

describe("UntrackedLinesClient", () => {
  const client = new UntrackedLinesClient();
  let folder: string;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "verdikt-untracked-"));
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  async function file(name: string, content: string | Uint8Array) {
    const path = join(folder, name);
    await writeFile(path, content);
    return path;
  }

  it("counts the lines of a text file, the last one with or without its line break", async () => {
    await expect(client.count(await file("a.txt", "one\ntwo\n"))).resolves.toBe(
      2,
    );
    await expect(client.count(await file("b.txt", "one\ntwo"))).resolves.toBe(
      2,
    );
  });

  it("counts no line in an empty file", async () => {
    await expect(client.count(await file("empty.txt", ""))).resolves.toBe(0);
  });

  it("does not count a binary file", async () => {
    const path = await file("logo.png", new Uint8Array([137, 80, 0, 10, 1]));

    await expect(client.count(path)).resolves.toBeNull();
  });

  it("does not count a file over one mebibyte", async () => {
    const path = await file("big.txt", "x\n".repeat(512 * 1024 + 1));

    await expect(client.count(path)).resolves.toBeNull();
  });

  it("does not follow a symbolic link, nor count a folder or a missing file", async () => {
    const target = await file("target.txt", "one\n");
    const link = join(folder, "link.txt");
    await symlink(target, link);

    await expect(client.count(link)).resolves.toBeNull();
    await expect(client.count(folder)).resolves.toBeNull();
    await expect(client.count(join(folder, "nowhere"))).resolves.toBeNull();
  });

  it.skipIf(RUNS_AS_ROOT)("does not count a file it cannot read", async () => {
    const path = await file("secret.txt", "one\n");
    await chmod(path, 0o000);

    await expect(client.count(path)).resolves.toBeNull();
  });
});
