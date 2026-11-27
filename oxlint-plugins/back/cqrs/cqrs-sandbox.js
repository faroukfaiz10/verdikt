import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after } from "node:test";

export function plantCore(files) {
  const root = mkdtempSync(join(tmpdir(), "verdikt-cqrs-"));
  for (const [relative, text] of Object.entries(files)) {
    const path = join(root, "packages/core/src", relative);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  after(() => rmSync(root, { recursive: true, force: true }));
  return (relative) => join(root, "packages/core/src", relative);
}
