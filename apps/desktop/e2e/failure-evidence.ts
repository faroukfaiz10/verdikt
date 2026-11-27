import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  type ElectronApplication,
  test,
  type TestInfo,
} from "@playwright/test";

const LOG_FILES = ["main.log", "host.log"] as const;
const SCREENSHOT_TIMEOUT_MS = 5000;

function runningTest(): TestInfo | null {
  try {
    return test.info();
  } catch {
    return null;
  }
}

export async function attachAppEvidence(
  app: ElectronApplication,
  userData: string,
): Promise<void> {
  const info = runningTest();
  if (info === null) return;
  const window = app.windows()[0];
  const screenshot =
    window === undefined
      ? null
      : await window
          .screenshot({ timeout: SCREENSHOT_TIMEOUT_MS })
          .catch(() => null);
  if (screenshot !== null) {
    await info.attach("screenshot", {
      body: screenshot,
      contentType: "image/png",
    });
  }
  for (const file of LOG_FILES) {
    const path = join(userData, "logs", file);
    if (existsSync(path)) {
      await info.attach(file, { path, contentType: "text/plain" });
    }
  }
}

export async function attachServerEvidence(logs: string): Promise<void> {
  const info = runningTest();
  if (info === null) return;
  await info.attach("server.log", { body: logs, contentType: "text/plain" });
}
