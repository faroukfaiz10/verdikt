import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { BlobStorePort } from "./blob-store.port";
import { DiskBlobStoreAdapter } from "./disk-blob-store.adapter";
import { InMemoryBlobStoreAdapter } from "./in-memory-blob-store.adapter";

const KEY = "0195f0c4-5b7a-7000-8000-000000000001/ab/abcdef";

const BYTES = new TextEncoder().encode("# Plan\n");

interface StoreUnderTest {
  store: BlobStorePort;
  unwritable: () => Promise<BlobStorePort>;
}

describe.each([
  {
    name: "on disk",
    open: (directory: string): StoreUnderTest => ({
      store: new DiskBlobStoreAdapter({ root: join(directory, "blobs") }),
      unwritable: async () => {
        const file = join(directory, "a-file");
        await writeFile(file, "");
        return new DiskBlobStoreAdapter({ root: join(file, "blobs") });
      },
    }),
  },
  {
    name: "in memory",
    open: (): StoreUnderTest => ({
      store: new InMemoryBlobStoreAdapter(),
      unwritable: () => {
        const store = new InMemoryBlobStoreAdapter();
        store.refuseWrites();
        return Promise.resolve(store);
      },
    }),
  },
])("a blob store $name", ({ open }) => {
  let directory: string;
  let underTest: StoreUnderTest;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "verdikt-blob-store-"));
    underTest = open(directory);
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it("gives back the bytes it was given, and keeps the first ones when the same key is put again", async () => {
    const { store } = underTest;

    await store.put({ key: KEY, bytes: BYTES });
    await store.put({ key: KEY, bytes: new TextEncoder().encode("other") });

    await expect(store.has(KEY)).resolves.toBe(true);
    await expect(store.get(KEY)).resolves.toEqual(BYTES);
  });

  it("answers nothing for a key it was never given", async () => {
    const { store } = underTest;

    await expect(store.has(KEY)).resolves.toBe(false);
    await expect(store.get(KEY)).resolves.toBeNull();
  });

  it("says it can write, and fails when it cannot", async () => {
    await expect(underTest.store.ensureWritable()).resolves.toBeUndefined();
    await expect(
      (await underTest.unwritable()).ensureWritable(),
    ).rejects.toThrow(/the blob store cannot/);
  });
});
