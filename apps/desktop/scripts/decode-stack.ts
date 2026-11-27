import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";

import { readJsonFile } from "./lib/json-fields.js";
import { BUILD_INFO_FILE, buildInfoOf } from "./lib/source-maps.js";
import {
  type BundleEntry,
  decodeStack,
  type MapsBundle,
  sourceMapOf,
} from "./lib/stack-decode.js";

const [zipArgument, stackArgument] = process.argv.slice(2);
if (zipArgument === undefined || stackArgument === undefined) {
  console.error("usage: pnpm --filter desktop decode-stack <zip> <stack file>");
  process.exit(2);
}
const base = process.env.INIT_CWD ?? process.cwd();

function openZip(zip: string): MapsBundle {
  const directory = mkdtempSync(join(tmpdir(), "verdikt-maps-"));
  try {
    execFileSync("unzip", ["-q", zip, "-d", directory]);
    const info = buildInfoOf(readJsonFile(join(directory, BUILD_INFO_FILE)));
    const files = readdirSync(directory, { recursive: true, encoding: "utf8" })
      .map((file) => relative(directory, join(directory, file)))
      .map((file) => file.split(sep).join("/"));
    const present = new Set(files);
    const entries = new Map<string, BundleEntry>();
    for (const file of files) {
      if (/\.(?:mjs|cjs|js)$/.test(file)) {
        entries.set(file, {
          code: readFileSync(join(directory, file), "utf8"),
          map: present.has(`${file}.map`)
            ? sourceMapOf(readJsonFile(join(directory, `${file}.map`)))
            : null,
        });
      }
    }
    return { ...info, entries };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const result = decodeStack(
  readFileSync(resolve(base, stackArgument), "utf8"),
  openZip(resolve(base, zipArgument)),
);
for (const note of result.notes) {
  console.error(`note: ${note}`);
}
if (result.mismatches.length > 0) {
  console.error("THIS STACK DOES NOT MATCH THIS ZIP, do not trust a reading:");
  for (const mismatch of result.mismatches) {
    console.error(`  ${mismatch}`);
  }
  process.exit(1);
}
console.log(result.text);
