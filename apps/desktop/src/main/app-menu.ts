import type { Logger } from "@repo/logging/logger";
import { type Shortcut, SHORTCUTS } from "@repo/sdk/electron-bridge";
import { app, Menu, type MenuItemConstructorOptions, shell } from "electron";

import { openExternally } from "./security.js";

const HOMEPAGE = "https://github.com/verdikt-sh/verdikt";

const MOVED_CLOSE_WINDOW = "Shift+Command+W";

export function closeWindowAccelerator(
  shortcuts: readonly Shortcut[],
): string | null {
  const replaced = shortcuts.some(
    (shortcut) => shortcut.acts && shortcut.replacesMenuRole === "close",
  );
  return replaced ? MOVED_CLOSE_WINDOW : null;
}

function fileMenu(isMac: boolean): MenuItemConstructorOptions {
  if (!isMac) return { role: "fileMenu" };
  const accelerator = closeWindowAccelerator(SHORTCUTS);
  return {
    label: "File",
    submenu: [
      accelerator === null ? { role: "close" } : { role: "close", accelerator },
    ],
  };
}

export function buildAppMenu(logger: Logger): Menu {
  const isMac = process.platform === "darwin";
  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: "appMenu" as const }] : []),
    fileMenu(isMac),
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        ...(app.isPackaged ? [] : [{ role: "toggleDevTools" as const }]),
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    { role: "windowMenu" },
    {
      role: "help",
      submenu: [
        {
          label: "Verdikt on GitHub",
          click: () => {
            openExternally(HOMEPAGE, logger);
          },
        },
        {
          label: "Show Logs",
          click: () => {
            void showLogs(logger);
          },
        },
      ],
    },
  ];
  return Menu.buildFromTemplate(template);
}

async function showLogs(logger: Logger): Promise<void> {
  const directory = app.getPath("logs");
  const failure = await shell.openPath(directory);
  if (failure !== "") {
    logger.warn("failed to open the logs directory", { directory, failure });
  }
}
