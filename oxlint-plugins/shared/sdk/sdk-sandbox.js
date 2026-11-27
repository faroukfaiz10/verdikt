import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after } from "node:test";

export function inSdk(rest) {
  return `/work/verdikt/packages/sdk/src/${rest}`;
}

export function plantSdk(sandbox) {
  const { modules = [], files = {} } = sandbox;
  const root = mkdtempSync(join(tmpdir(), "verdikt-sdk-"));
  for (const moduleName of modules) {
    mkdirSync(join(root, "packages/core/src/modules", moduleName), {
      recursive: true,
    });
  }
  for (const [relative, text] of Object.entries(files)) {
    const path = join(root, "packages/sdk/src", relative);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  after(() => rmSync(root, { recursive: true, force: true }));
  return (relative) => join(root, "packages/sdk/src", relative);
}
