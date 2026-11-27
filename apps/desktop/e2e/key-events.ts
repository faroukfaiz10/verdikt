import type { ElectronApplication, Page } from "@playwright/test";

export type Modifier = "meta" | "alt" | "shift" | "control" | "isautorepeat";

export type KeyEvent = {
  type: "keyDown" | "char" | "keyUp";
  keyCode: string;
  modifiers: Modifier[];
};

export function sendKeys(
  app: ElectronApplication,
  events: KeyEvent[],
): Promise<void> {
  return app.evaluate(({ BrowserWindow }, sent) => {
    const contents = BrowserWindow.getAllWindows()[0]?.webContents;
    for (const event of sent) {
      contents?.sendInputEvent(event);
    }
  }, events);
}

export function chord(keyCode: string, modifiers: Modifier[]): KeyEvent[] {
  return [
    { type: "keyDown", keyCode, modifiers },
    { type: "keyUp", keyCode, modifiers },
  ];
}

export async function countPageKeys(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: string[] = [];
    Reflect.set(window, "__seenKeys", seen);
    for (const type of ["keydown", "keyup"]) {
      window.addEventListener(
        type,
        (event) => {
          if (event instanceof KeyboardEvent) {
            seen.push(
              `${event.type}:${event.metaKey ? "meta+" : ""}${event.code}`,
            );
          }
        },
        { capture: true },
      );
    }
  });
}

export function pageKeys(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const seen: unknown = Reflect.get(window, "__seenKeys");
    return Array.isArray(seen) ? seen.map(String) : [];
  });
}
