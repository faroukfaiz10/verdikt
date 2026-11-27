import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inflateRawSync } from "node:zlib";

import { build } from "tsdown";
import { expect, it, onTestFinished } from "vitest";

import configs from "../tsdown.config.js";

const YAZL_CLIENT = fileURLToPath(
  new URL(
    "../../../packages/core/src/modules/export/adapters/archive-writer/yazl.client.ts",
    import.meta.url,
  ),
);

interface ZipStream {
  add(path: string, bytes: Uint8Array): Promise<void>;
  finish(): Promise<void>;
}

interface BundledClient {
  YazlClient: new () => { stream(file: string): Promise<ZipStream> };
}

function isBundledClient(value: unknown): value is BundledClient {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "YazlClient") === "function"
  );
}

function mainConfig() {
  const main = (Array.isArray(configs) ? configs : [configs]).find(
    (config) => config.name === "main",
  );
  if (main === undefined) throw new Error("tsdown.config.ts has no main build");
  return main;
}

it("bundles a require() of a dual package as the main process does, getting the CommonJS build", async () => {
  const scratch = await mkdtemp(join(tmpdir(), "verdikt-bundled-main-"));
  onTestFinished(() => rm(scratch, { recursive: true, force: true }));
  await build({
    ...mainConfig(),
    config: false,
    logLevel: "error",
    entry: { client: YAZL_CLIENT },
    outDir: join(scratch, "dist"),
    sourcemap: false,
  });
  const bundled: unknown = await import(
    pathToFileURL(join(scratch, "dist", "client.mjs")).href
  );
  if (!isBundledClient(bundled)) {
    throw new Error("the bundled client does not export YazlClient");
  }
  const file = join(scratch, "work.zip");

  const zip = await new bundled.YazlClient().stream(file);
  await zip.add("task.md", new TextEncoder().encode("hello"));
  await zip.finish();

  const bytes = await readFile(file);
  const nameLength = bytes.readUInt16LE(26);
  const extraLength = bytes.readUInt16LE(28);
  const start = 30 + nameLength + extraLength;
  const end = bytes.lastIndexOf(Buffer.from("PK\u0007\u0008"));
  expect(bytes.subarray(0, 4)).toEqual(Buffer.from("PK\u0003\u0004"));
  expect(inflateRawSync(bytes.subarray(start, end)).toString()).toBe("hello");
});
