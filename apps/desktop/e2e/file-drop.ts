import type { Locator, Page } from "@playwright/test";

type Box = { x: number; y: number; width: number; height: number };

export async function boxOf(locator: Locator): Promise<Box> {
  await locator.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error("expected a box on the screen");
  }
  return box;
}

export async function dragFileOver(
  page: Page,
  target: Locator,
  path: string,
): Promise<{ drop: () => Promise<void> }> {
  const box = await boxOf(target);
  const cdp = await page.context().newCDPSession(page);
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const data = { items: [], files: [path], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver"] as const) {
    await cdp.send("Input.dispatchDragEvent", { type, ...at, data });
  }
  return {
    drop: async () => {
      await cdp.send("Input.dispatchDragEvent", { type: "drop", ...at, data });
      await cdp.detach();
    },
  };
}
