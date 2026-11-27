import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after } from "node:test";

export function plantModules({ modules, files = {} }) {
  const root = mkdtempSync(join(tmpdir(), "verdikt-layout-"));
  const corePath = (relative) =>
    join(root, "packages/core/src/modules", relative);
  const appPath = (relative) => join(root, "apps/server/src/modules", relative);
  for (const moduleName of modules) {
    writeTextFile(corePath(`${moduleName}/${moduleName}.module.ts`), "");
    writeTextFile(appPath(`${moduleName}/${moduleName}.module.ts`), "");
  }
  for (const [relative, text] of Object.entries(files)) {
    writeTextFile(corePath(relative), text);
  }
  after(() => rmSync(root, { recursive: true, force: true }));
  return { inCore: corePath, inApp: appPath };
}

function writeTextFile(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
