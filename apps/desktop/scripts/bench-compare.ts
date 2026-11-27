import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { appDir, releasesDir } from "./lib/bench-app.js";
import {
  compareMeasures,
  comparisonRefusal,
  type Measure,
  parseMeasure,
} from "./lib/bench-measure.js";

const [first, second] = process.argv.slice(2);
if (first === undefined || second === undefined) {
  console.error(
    "usage: pnpm --filter desktop bench:compare <version A> <version B>",
  );
  process.exit(2);
}

function load(version: string): Measure {
  return parseMeasure(
    readFileSync(join(releasesDir, `${version}.json`), "utf8"),
  );
}

const before = load(first);
const after = load(second);
console.log(
  `${first} (${before.app.commit ?? "?"}, Electron ${before.runtime.electron}, macOS ${before.machine.osVersion}) -> ${second} (${after.app.commit ?? "?"}, Electron ${after.runtime.electron}, macOS ${after.machine.osVersion})`,
);
const refusal = comparisonRefusal(before, after);
if (refusal === null) {
  for (const row of compareMeasures(before, after)) {
    console.log(
      `${row.metric}\t${row.before.toFixed(1)}\t${row.after.toFixed(1)}\t${row.percent >= 0 ? "+" : ""}${row.percent.toFixed(1)}%${row.exceeded ? "\tOVER" : ""}`,
    );
  }
} else {
  console.log(refusal);
}

console.log(`\ncommits from ${first} to ${second}:`);
try {
  process.stdout.write(
    execFileSync(
      "git",
      [
        "log",
        "--oneline",
        `${before.app.commit ?? ""}..${after.app.commit ?? ""}`,
      ],
      { cwd: appDir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ),
  );
} catch {
  console.log("not in this repo's history: it was rewritten or is not fetched");
}
