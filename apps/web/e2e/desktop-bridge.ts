import type { Page } from "@playwright/test";
import { DESKTOP_GLOBAL, HOST_LOST_MESSAGE } from "@repo/sdk/electron-bridge";

import { FIRST_LAUNCH_MARK } from "../src/lib/first-launch-mark.ts";

export async function pretendDesktopShell(page: Page): Promise<void> {
  await page.addInitScript(
    ({ global, firstLaunch }) => {
      Reflect.set(window, global, {
        platform: "darwin",
        versions: { electron: "0", chrome: "0", node: "0" },
        pathOfFile: () => null,
      });
      localStorage.setItem(firstLaunch.key, firstLaunch.value);
    },
    { global: DESKTOP_GLOBAL, firstLaunch: FIRST_LAUNCH_MARK },
  );
}

export async function loseHost(page: Page): Promise<void> {
  await page.evaluate((type) => {
    window.postMessage({ type }, "*");
  }, HOST_LOST_MESSAGE);
}
