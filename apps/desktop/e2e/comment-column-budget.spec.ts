import { expect, type Locator, test } from "@playwright/test";

import {
  columnButton,
  commentColumn,
  commentOnDocument,
  documentOf,
  openDocument,
  PARAGRAPHS,
  quoteOf,
  sizeWindowKeepingDeviceScale,
} from "./comments-screen.js";
import { cleanCreatedTasks, createTask } from "./created-task.js";
import { TIMING_TAG, withApp } from "./launch-app.js";
import { fakeClaude } from "./new-task-screen.js";
import { fullPageButton, writeTaskDocument } from "./reader-screen.js";

type Step = {
  mounted: number;
  span: number;
  smallestCard: number;
};

type Pass = { costs: number[]; steps: Step[]; unscrolled: number };

type Walk = { passes: Pass[]; longTasks: number };

const WINDOW = { width: 1440, height: 900 };
const THREADS = 200;
const PARAGRAPHS_PER_THREAD = PARAGRAPHS / THREADS;
const ROUNDS = 3;
const FRAME_BUDGET_MS = 16;
const BAND_WIDEN_PX = 400;
const BAND_ROUNDING_PX = 400;
const BAND_REACH_PX = 2 * (BAND_WIDEN_PX + BAND_ROUNDING_PX);
const COLLAPSED_CARD_ESTIMATE_PX = 96;
const CARD_GAP_PX = 8;
const CARDS_CUT_AT_BOTH_EDGES = 2;
const WARM_UP_MS = 1000;
const SETTLE_MS = 500;
const TIMEOUT_MS = 180_000;

test.afterEach(() => {
  cleanCreatedTasks();
});

function cardsTheBandCanHold({ span, smallestCard }: Step): number {
  const pitch =
    Math.min(smallestCard, COLLAPSED_CARD_ESTIMATE_PX) + CARD_GAP_PX;
  return Math.floor((span + BAND_REACH_PX) / pitch) + CARDS_CUT_AT_BOTH_EDGES;
}

function walkTopToBottom(
  shown: Locator,
  { rounds, settleMs }: { rounds: number; settleMs: number },
): Promise<Walk> {
  return shown.evaluate(
    (element, { passes: wanted, settle, lastQuote }) =>
      new Promise<Walk>((resolve) => {
        const entries: PerformanceEntry[] = [];
        const observer = new PerformanceObserver((list) => {
          entries.push(...list.getEntries());
        });
        observer.observe({ type: "longtask" });
        const passes: Pass[] = [];
        const step = element.clientHeight / 3;
        let scrolledAt: number | null = null;
        const onScroll = () => {
          scrolledAt ??= performance.now();
        };
        document.addEventListener("scroll", onScroll, { capture: true });
        const finish = () => {
          document.removeEventListener("scroll", onScroll, { capture: true });
          setTimeout(() => {
            observer.disconnect();
            resolve({ passes, longTasks: entries.length });
          }, settle);
        };
        const stepOf = (): Step => {
          const rowElements = [...element.querySelectorAll("[data-index]")];
          const rows = rowElements.map((row) => row.getBoundingClientRect());
          const cards = [...element.querySelectorAll("[data-column-card]")].map(
            (card) => card.getBoundingClientRect(),
          );
          const rowsTop = Math.min(...rows.map(({ top }) => top));
          const rowsBottom = Math.max(...rows.map(({ bottom }) => bottom));
          const unbounded = rowElements.some((row) =>
            (row.textContent ?? "").includes(lastQuote),
          );
          const bottom = unbounded
            ? Math.max(rowsBottom, ...cards.map(({ bottom: end }) => end))
            : rowsBottom;
          return {
            mounted: cards.length,
            span: bottom - rowsTop,
            smallestCard: Math.min(...cards.map(({ height }) => height)),
          };
        };
        const stepDown = (pass: Pass) => {
          requestAnimationFrame(() => {
            const at = element.scrollTop;
            const setAt = performance.now();
            scrolledAt = null;
            element.scrollTop = at + step;
            const setting = performance.now() - setAt;
            requestAnimationFrame(() => {
              const channel = new MessageChannel();
              channel.port1.addEventListener(
                "message",
                () => {
                  if (element.scrollTop <= at) {
                    next();
                    return;
                  }
                  if (scrolledAt === null) {
                    pass.unscrolled += 1;
                  } else {
                    pass.costs.push(setting + performance.now() - scrolledAt);
                  }
                  pass.steps.push(stepOf());
                  stepDown(pass);
                },
                { once: true },
              );
              channel.port1.start();
              channel.port2.postMessage(null);
            });
          });
        };
        const next = () => {
          if (passes.length === wanted) {
            finish();
            return;
          }
          element.scrollTop = 0;
          const pass: Pass = { costs: [], steps: [], unscrolled: 0 };
          passes.push(pass);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              stepDown(pass);
            });
          });
        };
        next();
      }),
    {
      passes: rounds,
      settle: settleMs,
      lastQuote: quoteOf(PARAGRAPHS - 1),
    },
  );
}

function medianOfRounds(passes: readonly Pass[]): number[] {
  const steps = Math.min(...passes.map(({ costs }) => costs.length));
  return Array.from({ length: steps }, (_, index) => {
    const rounds = passes
      .map(({ costs }) => costs[index] ?? Infinity)
      .toSorted((first, second) => first - second);
    return rounds[Math.floor(rounds.length / 2)] ?? Infinity;
  });
}

test(
  "scrolling a document of 200 threads with the column on costs under 16 ms per frame, at the median of three rounds, with no long task and few cards mounted",
  { tag: TIMING_TAG },
  async () => {
    test.setTimeout(TIMEOUT_MS);
    await withApp(
      test.info().outputPath("user-data"),
      async (app) => {
        const page = await app.firstWindow();
        await sizeWindowKeepingDeviceScale(app, WINDOW);
        const { taskId, taskFolder } = await createTask(
          app,
          page,
          "Review the long plan beside its comments",
        );
        writeTaskDocument(taskFolder, "review.md", documentOf(0));
        await commentOnDocument(page, {
          taskId,
          name: "review.md",
          quotes: Array.from({ length: THREADS }, (_, index) =>
            quoteOf(index * PARAGRAPHS_PER_THREAD),
          ),
        });
        const shown = await openDocument(page, "review.md");
        await expect(
          shown
            .locator("[data-block]")
            .filter({ hasText: quoteOf(0) })
            .getByRole("button", { name: "1 comment on this passage" }),
        ).toBeVisible();

        await fullPageButton(page).click();
        await columnButton(page).click();
        await expect(
          commentColumn(page).locator("[data-column-card]").first(),
        ).toBeVisible();
        await walkTopToBottom(shown, { rounds: 1, settleMs: 0 });
        await page.waitForTimeout(WARM_UP_MS);

        const walk = await walkTopToBottom(shown, {
          rounds: ROUNDS,
          settleMs: SETTLE_MS,
        });
        const medians = medianOfRounds(walk.passes);
        const steps = walk.passes.flatMap((pass) => pass.steps);
        const mounted = steps.map((shownStep) => shownStep.mounted);
        process.stdout.write(
          `column scroll: ${String(medians.length)} steps, slowest median ${Math.max(...medians).toFixed(1)} ms, at most ${String(Math.max(...mounted))} cards mounted\n`,
        );

        expect(walk.passes.map((pass) => pass.unscrolled)).toEqual(
          walk.passes.map(() => 0),
        );
        expect(walk.longTasks).toBe(0);
        expect(medians.length).toBeGreaterThan(0);
        expect(medians.filter((ms) => ms >= FRAME_BUDGET_MS)).toEqual([]);
        expect(mounted.filter((count) => count === 0)).toEqual([]);
        expect(
          steps.filter(
            (shownStep) => shownStep.mounted > cardsTheBandCanHold(shownStep),
          ),
        ).toEqual([]);
      },
      { env: fakeClaude() },
    );
  },
);
