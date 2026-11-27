import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { Page } from "@playwright/test";
import { build } from "tsdown";

import type {
  FloodReading,
  InterruptReading,
  TerminalProbe,
  TerminalSnapshot,
} from "./terminal-probe.page.js";

const entry = fileURLToPath(new URL("terminal-probe.page.ts", import.meta.url));

export const HEAVY_SQL = {
  sql: "with recursive c(x) as (select 1 union all select x + 1 from c where x < 9000000) select count(*) from c",
  every: 50,
};

export function percentile99(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return (
    sorted[Math.ceil(sorted.length * 0.99) - 1] ?? Number.POSITIVE_INFINITY
  );
}

declare global {
  var terminalProbe: TerminalProbe;
}

async function buildTerminalProbe(outDir: string): Promise<string> {
  await build({
    config: false,
    entry: { "terminal-probe": entry },
    outDir,
    format: "iife",
    platform: "browser",
    target: "chrome130",
    dts: false,
    logLevel: "silent",
    deps: { alwaysBundle: [/.*/] },
    inputOptions: {
      resolve: { conditionNames: ["source", "import", "browser", "default"] },
    },
  });
  return readFileSync(join(outDir, "terminal-probe.iife.js"), "utf8");
}

export async function installTerminalProbe(
  page: Page,
  outDir: string,
): Promise<void> {
  await page.evaluate(await buildTerminalProbe(outDir));
}

export function openProbedTerminal(page: Page): Promise<string> {
  return page.evaluate(() => globalThis.terminalProbe.open());
}

export function refusalToOpen(page: Page): Promise<string | null> {
  return page.evaluate(() => globalThis.terminalProbe.refusalToOpen());
}

export function refusalToOpenShell(
  page: Page,
  taskId: string,
): Promise<string | null> {
  return page.evaluate(
    (id) => globalThis.terminalProbe.refusalToOpenShell(id),
    taskId,
  );
}

export function typeInto(
  page: Page,
  terminalId: string,
  text: string,
): Promise<void> {
  return page.evaluate(
    ([id, typed]) => {
      globalThis.terminalProbe.input(id, typed);
    },
    [terminalId, text] as const,
  );
}

export function setTerminalVisible(
  page: Page,
  terminalId: string,
  visible: boolean,
): Promise<void> {
  return page.evaluate(
    ([id, shown]) => {
      globalThis.terminalProbe.setVisible(id, shown);
    },
    [terminalId, visible] as const,
  );
}

export function readTerminal(
  page: Page,
  terminalId: string,
): Promise<TerminalSnapshot> {
  return page.evaluate((id) => globalThis.terminalProbe.read(id), terminalId);
}

export function closeTerminal(page: Page, terminalId: string): Promise<void> {
  return page.evaluate((id) => globalThis.terminalProbe.close(id), terminalId);
}

export function echoLatencies(
  page: Page,
  terminalId: string,
  count: number,
): Promise<number[]> {
  return page.evaluate(
    ([id, keys]) => globalThis.terminalProbe.echoLatencies(id, keys),
    [terminalId, count] as const,
  );
}

export async function screenEchoLatency(
  page: Page,
  key: string,
): Promise<number> {
  await page.evaluate(() => {
    globalThis.terminalProbe.watchScreenEcho();
  });
  await page.keyboard.press(key);
  return page.evaluate(() => globalThis.terminalProbe.screenEchoLatency());
}

export function pingHost(page: Page): Promise<number> {
  return page.evaluate(() => globalThis.terminalProbe.pingHost());
}

export function openFlood(page: Page, acknowledging: boolean): Promise<string> {
  return page.evaluate(
    (acks) => globalThis.terminalProbe.openFlood(acks),
    acknowledging,
  );
}

export function readFlood(
  page: Page,
  terminalId: string,
): Promise<FloodReading> {
  return page.evaluate(
    (id) => globalThis.terminalProbe.readFlood(id),
    terminalId,
  );
}

export function acknowledgeFlood(
  page: Page,
  terminalId: string,
): Promise<void> {
  return page.evaluate((id) => {
    globalThis.terminalProbe.acknowledgeFlood(id);
  }, terminalId);
}

export function openInterruptible(
  page: Page,
  parseCharsPerMs: number | null,
): Promise<string> {
  return page.evaluate(
    (rate) => globalThis.terminalProbe.openInterruptible(rate),
    parseCharsPerMs,
  );
}

export function interrupt(page: Page, terminalId: string): Promise<void> {
  return page.evaluate((id) => {
    globalThis.terminalProbe.interrupt(id);
  }, terminalId);
}

export function readInterrupt(
  page: Page,
  terminalId: string,
): Promise<InterruptReading> {
  return page.evaluate(
    (id) => globalThis.terminalProbe.readInterrupt(id),
    terminalId,
  );
}

export function attachProbedTerminal(
  page: Page,
  terminalId: string,
): Promise<string | null> {
  return page.evaluate((id) => globalThis.terminalProbe.attach(id), terminalId);
}
