import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { withApp } from "./launch-app.js";
import { startLaunchLog } from "./launched-processes.js";
import { waitForLine } from "./log-files.js";
import {
  holdMachineClipboard,
  releaseMachineClipboard,
} from "./machine-clipboard.js";
import { describeMachineLoad, isMachineBusy } from "./machine-load.js";

export default async function warmUp(): Promise<void> {
  startLaunchLog();
  holdMachineClipboard();
  if (isMachineBusy()) {
    console.warn(
      `the machine is busy (${describeMachineLoad()}): a failure tagged @timing may come from the machine, not the code`,
    );
  }
  const userData = mkdtempSync(join(tmpdir(), "verdikt-e2e-warm-up-"));
  try {
    await withApp(userData, async (app) => {
      await app.firstWindow();
      await waitForLine(join(userData, "logs"), {
        file: "main.log",
        match: (line) => line.msg === "host ready",
      });
    });
  } catch (error) {
    releaseMachineClipboard();
    throw error;
  } finally {
    rmSync(userData, { recursive: true, force: true });
  }
}
