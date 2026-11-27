import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { resultsDir } from "./bench-app.js";
import { type Measure, parseMeasure } from "./bench-measure.js";

export function readResults(): Measure[] {
  if (!existsSync(resultsDir)) {
    return [];
  }
  return readdirSync(resultsDir)
    .filter((name) => name.endsWith(".json") && !name.startsWith("leaks-"))
    .flatMap((name) => {
      try {
        return [parseMeasure(readFileSync(join(resultsDir, name), "utf8"))];
      } catch {
        return [];
      }
    });
}
