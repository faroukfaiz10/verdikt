import { expect, type Page, type Route, test } from "@playwright/test";

import { pretendDesktopShell } from "./desktop-bridge";

type HeldChunk = { requested: Promise<void>; release: () => void };

async function holdTooltipChunk(page: Page): Promise<HeldChunk> {
  const requested = Promise.withResolvers<void>();
  const released = Promise.withResolvers<void>();
  await page.route("**/assets/tooltip-host-*.js", async (route: Route) => {
    requested.resolve();
    await released.promise;
    await route.continue();
  });
  return {
    requested: requested.promise,
    release: () => {
      released.resolve();
    },
  };
}

async function openShell(page: Page): Promise<HeldChunk> {
  await pretendDesktopShell(page);
  const chunk = await holdTooltipChunk(page);
  await page.goto("/missing");
  await expect(page.getByText("Page not found")).toBeVisible();
  return chunk;
}

function newTask(page: Page) {
  return page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "New task" });
}

test("the first hover of a fresh page shows the tooltip, even before the tooltip has loaded", async ({
  page,
}) => {
  const chunk = await openShell(page);
  await chunk.requested;

  await newTask(page).hover();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  chunk.release();

  await expect(page.getByRole("tooltip")).toHaveText("New task⌘N");
});

test("a trigger focused before the tooltip has loaded keeps its focus and shows its tooltip", async ({
  page,
}) => {
  const chunk = await openShell(page);
  await chunk.requested;
  const trigger = newTask(page);

  await trigger.focus();
  await trigger.evaluate((element) => {
    Reflect.set(globalThis, "focusedTrigger", element);
  });
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  chunk.release();

  await expect(page.getByRole("tooltip")).toHaveText("New task⌘N");
  await expect(trigger).toHaveAttribute("aria-describedby", /\S/);
  expect(
    await page.evaluate(
      () =>
        document.activeElement === Reflect.get(globalThis, "focusedTrigger"),
    ),
  ).toBe(true);
});
