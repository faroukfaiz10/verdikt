import { access } from "node:fs/promises";
import { join } from "node:path";

import type { Logger } from "@repo/logging/logger";
import { app } from "electron";

const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

async function hasUpdateConfig(): Promise<boolean> {
  try {
    await access(join(process.resourcesPath, "app-update.yml"));
    return true;
  } catch {
    return false;
  }
}

async function disabledReason(): Promise<string | null> {
  if (!app.isPackaged) {
    return "the app is not packaged";
  }
  if (process.env.VERDIKT_DISABLE_UPDATES === "1") {
    return "VERDIKT_DISABLE_UPDATES is set";
  }
  if (!(await hasUpdateConfig())) {
    return "the build has no app-update.yml";
  }
  return null;
}

export async function startAutoUpdates(logger: Logger): Promise<void> {
  const reason = await disabledReason();
  if (reason !== null) {
    logger.info("auto-update disabled", { reason });
    return;
  }
  const { autoUpdater } = await import("electron-updater");
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("error", (error: unknown) => {
    logger.error("auto-update failed", { err: error });
  });
  autoUpdater.on("update-downloaded", (info: { version: string }) => {
    logger.info("update downloaded, installs on quit", {
      version: info.version,
    });
  });
  const check = (): void => {
    autoUpdater.checkForUpdates().catch((error: unknown) => {
      logger.error("update check failed", { err: error });
    });
  };
  check();
  setInterval(check, CHECK_INTERVAL_MS).unref();
}
