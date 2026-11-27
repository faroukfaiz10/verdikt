import {
  type ElectronApplication,
  expect,
  type Page,
  test,
} from "@playwright/test";

import { withApp } from "./launch-app.js";
import { mockupTasks } from "./mockup-tasks.js";

const MOCKUP_TASKS = mockupTasks(60);
const FIRST = "Rate limiting on the public API";
const SECOND = "Widget dark mode";
const SWITCHES = 20;
const SWITCH_P99_MS = 100;
const SHOWN_TIMEOUT_MS = 5000;
const TASK_VIEW = /\/tasks\/[0-9a-f-]{36}$/u;

function percentile(values: number[], share: number): number {
  const sorted = values.toSorted((a, b) => a - b);
  return (
    sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ??
    Number.POSITIVE_INFINITY
  );
}

async function openApp(app: ElectronApplication): Promise<Page> {
  const page = await app.firstWindow();
  await expect(page).toHaveURL(TASK_VIEW);
  await expect(page.getByRole("tree", { name: "Tasks" })).toBeVisible();
  return page;
}

async function switchSeries(page: Page, titles: string[]): Promise<number[]> {
  return page.evaluate(
    async ({ names, timeoutMs }) => {
      const shows = (name: string): boolean =>
        [...document.querySelectorAll("h1")].some(
          (heading) => heading.textContent.trim() === name,
        );
      const switchTo = (name: string) =>
        new Promise<number>((resolve, reject) => {
          const row = [
            ...document.querySelectorAll('[role="treeitem"][aria-level="1"]'),
          ].find((item) => item.getAttribute("aria-label")?.startsWith(name));
          const link = row?.querySelector("a");
          if (link === null || link === undefined) {
            reject(new Error(`no task row named ${name}`));
            return;
          }
          const since = performance.now();
          const timer = setTimeout(() => {
            observer.disconnect();
            reject(new Error(`${name} was not shown`));
          }, timeoutMs);
          const observer = new MutationObserver(() => {
            if (!shows(name)) return;
            observer.disconnect();
            clearTimeout(timer);
            requestAnimationFrame(() => {
              resolve(performance.now() - since);
            });
          });
          observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
          });
          link.click();
        });
      const latencies: number[] = [];
      for (const name of names) {
        latencies.push(await switchTo(name));
      }
      return latencies;
    },
    { names: titles, timeoutMs: SHOWN_TIMEOUT_MS },
  );
}

test("switching from one task to another shows the other one's task view within 100 ms at p99", async () => {
  await withApp(
    test.info().outputPath("user-data"),
    async (app) => {
      const page = await openApp(app);
      for (const title of [SECOND, FIRST]) {
        await page
          .getByRole("tree", { name: "Tasks" })
          .getByRole("treeitem", { level: 1, name: title })
          .click();
        await expect(
          page.getByRole("heading", { level: 1, name: title }),
        ).toBeVisible();
      }

      const latencies = await switchSeries(
        page,
        Array.from({ length: SWITCHES }, (_, index) =>
          index % 2 === 0 ? SECOND : FIRST,
        ),
      );

      process.stdout.write(
        `task switch: p50 ${percentile(latencies, 0.5).toFixed(1)} ms, p99 ${percentile(latencies, 0.99).toFixed(1)} ms, max ${Math.max(...latencies).toFixed(1)} ms over ${String(latencies.length)} switches\n`,
      );
      expect(percentile(latencies, 0.99)).toBeLessThan(SWITCH_P99_MS);
    },
    { seed: MOCKUP_TASKS },
  );
});
