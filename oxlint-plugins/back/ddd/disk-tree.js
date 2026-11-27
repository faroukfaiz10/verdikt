import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after } from "node:test";

export function plantEmptyFiles(relativePaths) {
  const root = mkdtempSync(join(tmpdir(), "verdikt-ddd-"));
  for (const relativePath of relativePaths) {
    const target = join(root, relativePath);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, "");
  }
  after(() => rmSync(root, { recursive: true, force: true }));
  return (relativePath) => join(root, relativePath);
}
