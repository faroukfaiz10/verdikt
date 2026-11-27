import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { expect, type Page } from "@playwright/test";

const EXECUTABLE = 0o755;

const EDITOR_URL = "verdikt-app://app/settings/editor";

export type FakeOpen = {
  env: Record<string, string>;
  folder: string;
  calls: () => string[][];
  failNext: () => void;
};

function quoted(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function lines(file: string): string[] {
  return existsSync(file)
    ? readFileSync(file, "utf8").split("\n").filter(Boolean)
    : [];
}

export function installFakeOpen(directory: string): FakeOpen {
  mkdirSync(directory, { recursive: true });
  const script = join(directory, "open");
  const calls = join(directory, "open-calls.ndjson");
  const failure = join(directory, "open-fails-next");
  writeFileSync(
    script,
    [
      "#!/bin/sh",
      'if [ "$1" = "--warm-up" ]; then exit 0; fi',
      `${quoted(process.execPath)} -e 'process.stdout.write(JSON.stringify(process.argv.slice(1)) + "\\n")' -- "$@" >> ${quoted(calls)}`,
      `if [ -e ${quoted(failure)} ]; then rm -f ${quoted(failure)}; echo 'LSCopyApplicationURLsForBundleIdentifier() failed' >&2; exit 1; fi`,
      "exit 0",
      "",
    ].join("\n"),
  );
  chmodSync(script, EXECUTABLE);
  execFileSync(script, ["--warm-up"], { stdio: "ignore" });
  return {
    env: { VERDIKT_OPEN_BIN: script, SHELL: "/bin/sh" },
    folder: directory,
    calls: () =>
      lines(calls).map((line) => {
        const parsed: unknown = JSON.parse(line);
        return Array.isArray(parsed) ? parsed.map(String) : [];
      }),
    failNext: () => {
      writeFileSync(failure, "");
    },
  };
}

export function installArgumentProbe(directory: string): {
  script: string;
  received: () => string[] | null;
} {
  mkdirSync(directory, { recursive: true });
  const script = join(directory, "probe.sh");
  const received = join(directory, "probe-received.ndjson");
  writeFileSync(
    script,
    `${quoted(process.execPath)} -e 'process.stdout.write(JSON.stringify(process.argv.slice(1)) + "\\n")' -- "$@" > ${quoted(received)}\n`,
  );
  return {
    script,
    received: () => {
      const [line] = lines(received);
      if (line === undefined) {
        return null;
      }
      const parsed: unknown = JSON.parse(line);
      return Array.isArray(parsed) ? parsed.map(String) : null;
    },
  };
}

function openInList(page: Page) {
  return page.getByRole("list", { name: "Open in" });
}

async function savedPosition(page: Page, label: string): Promise<number> {
  await page.goto(EDITOR_URL);
  const handles = openInList(page).getByRole("button", { name: /^Move / });
  await expect(handles.first()).toBeVisible();
  const labels = await handles.evaluateAll((found) =>
    found.map((handle) => handle.getAttribute("aria-label")),
  );
  return labels.indexOf(label);
}

export async function putFirst(page: Page, name: string): Promise<void> {
  const label = `Move ${name}`;
  await expect(async () => {
    const position = await savedPosition(page, label);
    expect(position).toBeGreaterThanOrEqual(0);
    if (position > 0) {
      await openInList(page)
        .getByRole("button", { name: label, exact: true })
        .focus();
      for (let step = 0; step < position; step += 1) {
        await page.keyboard.press("ArrowUp");
      }
    }
    expect(position).toBe(0);
  }).toPass();
}
