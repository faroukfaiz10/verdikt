import { chmod, mkdir, readdir, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import { YazlClient } from "@repo/core/modules/export/adapters/archive-writer/yazl.client";
import { ZipArchiveWriterAdapter } from "@repo/core/modules/export/adapters/archive-writer/zip-archive-writer.adapter";
import { ExportNameDomainService } from "@repo/core/modules/export/domain/services/export-name/export-name.domain-service";
import { afterEach, describe, expect, it } from "vitest";

const NAME = "verdikt-export-2026-11-13.zip";
const READ_ONLY = 0o555;
const WRITABLE = 0o755;

describe("ZipArchiveWriterAdapter", () => {
  const downloads = join(homedir(), "Downloads");
  const writer = new ZipArchiveWriterAdapter(
    new YazlClient(),
    new ExportNameDomainService(),
  );

  afterEach(async () => {
    await chmod(downloads, WRITABLE).catch(() => null);
    await rm(downloads, { recursive: true, force: true });
  });

  it("fails the entries and the close when Downloads refuses the file, and leaves nothing", async () => {
    await mkdir(downloads, { recursive: true });
    await chmod(downloads, READ_ONLY);

    const archive = await writer.open(NAME);

    await archive
      .add({ path: "a.md", bytes: new TextEncoder().encode("a") })
      .catch(() => null);
    await expect(archive.close()).rejects.toThrow(/EACCES/u);
    await expect(
      archive.add({ path: "b.md", bytes: new TextEncoder().encode("b") }),
    ).rejects.toThrow(/EACCES/u);
    await archive.abort();
    await expect(readdir(downloads)).resolves.toEqual([]);
  });

  it("refuses to locate a hidden or an empty name", async () => {
    await expect(writer.locate("")).resolves.toBeNull();
    await expect(writer.locate(".verdikt-export.zip")).resolves.toBeNull();
  });
});
