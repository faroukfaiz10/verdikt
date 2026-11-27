import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { portlessModules, specExceptions } from "./core-module.js";

const modules = fileURLToPath(
  new URL("../../../packages/core/src/modules/", import.meta.url),
);

const exceptionLists = [
  {
    name: "specExceptions",
    entries: specExceptions,
    matches: (entry) => existsSync(join(modules, entry)),
  },
  {
    name: "portlessModules",
    entries: portlessModules,
    matches: (entry) => existsSync(join(modules, entry, `${entry}.module.ts`)),
  },
];

const skip = existsSync(modules) ? false : "packages/core is not in the tree";

describe("the exceptions of the core layout rules", () => {
  for (const { name, entries, matches } of exceptionLists) {
    it(`${name} names only files and modules of the repo`, { skip }, () => {
      const unmatched = entries.filter((entry) => !matches(entry));

      assert.deepEqual(
        unmatched,
        [],
        `${name} holds entries that match nothing in packages/core/src/modules; remove them: ${unmatched.join(", ")}`,
      );
    });
  }
});
