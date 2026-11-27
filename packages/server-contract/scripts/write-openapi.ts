import { spawnSync } from "node:child_process";
import { copyFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import {
  BASELINE_PATH,
  SNAPSHOT_PATH,
  generateServerDocument,
} from "./openapi-document.js";

const OXFMT = fileURLToPath(
  new URL("../../../node_modules/.bin/oxfmt", import.meta.url),
);

const target = process.argv[2];

if (target === "snapshot") {
  const document = await generateServerDocument();
  await writeFile(SNAPSHOT_PATH, `${JSON.stringify(document, null, 2)}\n`);
  const formatted = spawnSync(OXFMT, [SNAPSHOT_PATH], { stdio: "inherit" });
  if (formatted.status !== 0) {
    throw new Error(`oxfmt exited with ${String(formatted.status)}`);
  }
  console.log(`wrote ${SNAPSHOT_PATH}`);
} else if (target === "baseline") {
  await copyFile(SNAPSHOT_PATH, BASELINE_PATH);
  console.log(
    `froze ${SNAPSHOT_PATH} as ${BASELINE_PATH}: commit it with a message that says the baseline moved`,
  );
} else {
  throw new Error(
    `write-openapi takes snapshot or baseline, not ${String(target)}`,
  );
}
