import { expect, test, type Page } from "@playwright/test";

import { pretendDesktopShell } from "./desktop-bridge";

const probeMotion = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.animation = "spin 1s linear infinite";
    probe.style.transition = "opacity 300ms";
    document.body.append(probe);
    const style = getComputedStyle(probe);
    const motion = {
      animationDuration: style.animationDuration,
      animationIterationCount: style.animationIterationCount,
      transitionDuration: style.transitionDuration,
    };
    probe.remove();
    return motion;
  });

const revealDelay = (page: Page) =>
  page.getByRole("status", { name: "Loading" }).evaluate((status) => {
    const style = getComputedStyle(status);
    return [style.animationDelay, style.animationFillMode];
  });

const spinnerAnimation = (page: Page) =>
  page
    .getByRole("status", { name: "Loading" })
    .locator("svg")
    .evaluate((svg) => getComputedStyle(svg).animationName);

test.describe("with no motion preference", () => {
  test.use({ reducedMotion: "no-preference" });

  test("animations and transitions keep their timing", async ({ page }) => {
    await page.goto("/");

    expect(await probeMotion(page)).toEqual({
      animationDuration: "1s",
      animationIterationCount: "infinite",
      transitionDuration: "0.3s",
    });
  });

  test("the loading indicator spins", async ({ page }) => {
    await pretendDesktopShell(page);
    await page.goto("/");

    expect(await spinnerAnimation(page)).toBe("spin");
  });

  test("the loading indicator waits before it shows and keeps no animation once shown", async ({
    page,
  }) => {
    await pretendDesktopShell(page);
    await page.goto("/");

    expect(await revealDelay(page)).toEqual(["0.3s", "backwards"]);
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("every animation and transition runs once and at once", async ({
    page,
  }) => {
    await page.goto("/");

    expect(await probeMotion(page)).toEqual({
      animationDuration: "1e-05s",
      animationIterationCount: "1",
      transitionDuration: "1e-05s",
    });
  });

  test("the loading indicator pulses instead of spinning", async ({ page }) => {
    await pretendDesktopShell(page);
    await page.goto("/");

    const status = page.getByRole("status", { name: "Loading" });
    await expect(status).toBeVisible();
    const svg = status.locator("svg");
    expect(
      await svg.evaluate((element) => {
        const style = getComputedStyle(element);
        return [
          style.animationName,
          style.animationDuration,
          style.animationIterationCount,
        ];
      }),
    ).toEqual(["pulse", "2s", "infinite"]);
    expect(await revealDelay(page)).toEqual(["0.3s", "backwards"]);
  });
});
