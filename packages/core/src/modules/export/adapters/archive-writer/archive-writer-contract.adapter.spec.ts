import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { text } from "node:stream/consumers";

import type { ArchiveWriterPort } from "@repo/core/modules/export/adapters/archive-writer/archive-writer.port";
import {
  IN_MEMORY_DOWNLOADS,
  InMemoryArchiveWriterAdapter,
} from "@repo/core/modules/export/adapters/archive-writer/in-memory-archive-writer.adapter";
import { YazlClient } from "@repo/core/modules/export/adapters/archive-writer/yazl.client";
import { ZipArchiveWriterAdapter } from "@repo/core/modules/export/adapters/archive-writer/zip-archive-writer.adapter";
import { ExportNameDomainService } from "@repo/core/modules/export/domain/services/export-name/export-name.domain-service";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as yauzl from "yauzl";

const NAME = "verdikt-export-2026-11-13.zip";
const MANY = 10_000;
const MANY_WITHIN_MS = 20_000;

interface Writer {
  port: ArchiveWriterPort;
  downloads: string;
  entries: (name: string) => Promise<Record<string, string>>;
  plant: (name: string) => Promise<void>;
  leftovers: () => Promise<string[]>;
  close: () => Promise<void>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

async function readZip(path: string): Promise<Record<string, string>> {
  const zip = await yauzl.openPromise(path);
  const entries: Record<string, string> = {};
  try {
    for await (const entry of zip.eachEntry()) {
      entries[entry.fileName] = await text(
        await zip.openReadStreamPromise(entry),
      );
    }
  } finally {
    zip.close();
  }
  return entries;
}

function zipWriter(): Promise<Writer> {
  const downloads = join(homedir(), "Downloads");
  return Promise.resolve({
    port: new ZipArchiveWriterAdapter(
      new YazlClient(),
      new ExportNameDomainService(),
    ),
    downloads,
    entries: (name) => readZip(join(downloads, name)),
    plant: async (name) => {
      await mkdir(downloads, { recursive: true });
      await writeFile(join(downloads, name), "the user's own file");
    },
    leftovers: async () =>
      (await readdir(downloads)).filter((name) => name.endsWith(".partial")),
    close: () => rm(downloads, { recursive: true, force: true }),
  });
}

function memoryWriter(): Promise<Writer> {
  const port = new InMemoryArchiveWriterAdapter(new ExportNameDomainService());
  return Promise.resolve({
    port,
    downloads: IN_MEMORY_DOWNLOADS,
    entries: (name) =>
      Promise.resolve(
        Object.fromEntries(
          [...(port.archive(name) ?? new Map<string, Uint8Array>())].map(
            ([path, bytes]) => [path, decoder.decode(bytes)],
          ),
        ),
      ),
    plant: (name) => {
      port.put(name);
      return Promise.resolve();
    },
    leftovers: () => Promise.resolve(port.partials()),
    close: () => Promise.resolve(),
  });
}

describe.each([
  ["zip", zipWriter],
  ["memory", memoryWriter],
])("ArchiveWriterPort (%s)", (_name, make) => {
  let writer: Writer;

  beforeEach(async () => {
    writer = await make();
  });

  afterEach(async () => {
    await writer.close();
  });

  it("writes the entries it is given, UTF-8 names included, and shows where", async () => {
    const archive = await writer.port.open(NAME);
    await archive.add({
      path: "rate-limit/plan.md",
      bytes: encoder.encode("# Plan\n"),
    });
    await archive.add({
      path: "écrire-le-café/notes 日本.md",
      bytes: encoder.encode("Café ☕\n"),
    });
    await archive.add({ path: "manifest.json", bytes: encoder.encode("{}") });

    await expect(archive.close()).resolves.toEqual({
      name: NAME,
      shownPath: `~/Downloads/${NAME}`,
    });
    await expect(writer.entries(NAME)).resolves.toEqual({
      "rate-limit/plan.md": "# Plan\n",
      "écrire-le-café/notes 日本.md": "Café ☕\n",
      "manifest.json": "{}",
    });
    await expect(writer.leftovers()).resolves.toEqual([]);
  });

  it("never overwrites a file already there: it takes -2, then -3", async () => {
    await writer.plant(NAME);

    const second = await writer.port.open(NAME);
    await second.add({ path: "a.md", bytes: encoder.encode("a") });
    const third = await writer.port.open(NAME);
    await third.add({ path: "b.md", bytes: encoder.encode("b") });

    await expect(second.close()).resolves.toMatchObject({
      name: "verdikt-export-2026-11-13-2.zip",
    });
    await expect(third.close()).resolves.toMatchObject({
      name: "verdikt-export-2026-11-13-3.zip",
    });
    await expect(
      writer.entries("verdikt-export-2026-11-13-3.zip"),
    ).resolves.toEqual({ "b.md": "b" });
  });

  it("leaves nothing behind when the writing is aborted", async () => {
    const archive = await writer.port.open(NAME);
    await archive.add({ path: "a.md", bytes: encoder.encode("a") });

    await archive.abort();

    await expect(writer.leftovers()).resolves.toEqual([]);
    await expect(writer.port.locate(NAME)).resolves.toBeNull();
  });

  it("locates an export still in Downloads, and refuses any other name", async () => {
    const archive = await writer.port.open(NAME);
    await archive.close();

    await expect(writer.port.locate(NAME)).resolves.toBe(
      `${writer.downloads}/${NAME}`,
    );
    await expect(
      writer.port.locate("verdikt-export-2026-11-14.zip"),
    ).resolves.toBeNull();
    await expect(writer.port.locate(`../${NAME}`)).resolves.toBeNull();
  });

  it(`writes ${MANY} small entries in a bounded time`, async () => {
    const started = performance.now();
    const archive = await writer.port.open(NAME);
    for (let index = 0; index < MANY; index += 1) {
      await archive.add({
        path: `task/${index}.md`,
        bytes: encoder.encode(`${index}\n`),
      });
    }
    await archive.close();

    expect(performance.now() - started).toBeLessThan(MANY_WITHIN_MS);
    const entries = await writer.entries(NAME);
    expect(Object.keys(entries)).toHaveLength(MANY);
    expect(entries["task/9999.md"]).toBe("9999\n");
  });
});
