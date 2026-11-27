import type { ElectronApplication, Page } from "@playwright/test";

export async function firstWindowSeenBy(
  app: ElectronApplication,
  mark: string,
): Promise<Page> {
  const page = await app.firstWindow();
  const watching = await page.evaluate(
    (name) => Reflect.has(window, name),
    mark,
  );
  if (!watching) {
    await page.reload();
  }
  return page;
}
