import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { type ElectronApplication, expect, test } from "@playwright/test";

import { withApp } from "./launch-app.js";
import { requireNumberField, stringField, waitForLine } from "./log-files.js";

const FIXTURE = fileURLToPath(
  new URL("fixtures/host-writes-on-request.mts", import.meta.url),
);
const LINE_LIMIT = 64 * 1024;
const FROZEN_MS = 1000;
const LINE_TIMEOUT_MS = 180_000;

type Stage = {
  app: ElectronApplication;
  write: (text: string) => Promise<void>;
  flush: (mark: string) => Promise<void>;
  hostLog: () => string;
};

async function withHostWriting(
  use: (stage: Stage) => Promise<void>,
): Promise<void> {
  const root = test.info().outputPath("host-log");
  mkdirSync(root, { recursive: true });
  const userData = join(root, "user-data");
  const logs = join(userData, "logs");
  const request = join(root, "write-request");
  const write = async (text: string): Promise<void> => {
    writeFileSync(`${request}.tmp`, text);
    renameSync(`${request}.tmp`, request);
    await expect
      .poll(() => existsSync(request), { timeout: LINE_TIMEOUT_MS })
      .toBe(false);
  };
  const flush = async (mark: string): Promise<void> => {
    await write(`${mark}\n`);
    await waitForLine(logs, {
      file: "host.log",
      match: (line) => stringField(line, "msg") === mark,
      timeout: LINE_TIMEOUT_MS,
    });
  };
  await withApp(
    userData,
    async (app) => {
      const first = await waitForLine(logs, {
        file: "main.log",
        match: (line) => line.msg === "host ready",
      });
      const firstPid = requireNumberField(first, "pid");
      await app.evaluate((_electron, nodeOptions) => {
        process.env.NODE_OPTIONS = nodeOptions;
      }, `--import=${FIXTURE}`);
      process.kill(firstPid, "SIGKILL");
      await waitForLine(logs, {
        file: "main.log",
        match: (line) => line.msg === "host ready" && line.pid !== firstPid,
      });
      await use({
        app,
        write,
        flush,
        hostLog: () => readFileSync(join(logs, "host.log"), "utf8"),
      });
    },
    { env: { VERDIKT_E2E_HOST_WRITE_REQUEST: request } },
  );
}

async function watchMainLoop(app: ElectronApplication): Promise<void> {
  await app.evaluate(() => {
    const watch = { longestGapMs: 0 };
    let last = performance.now();
    setInterval(() => {
      const now = performance.now();
      watch.longestGapMs = Math.max(watch.longestGapMs, now - last);
      last = now;
    }, 5);
    Reflect.set(globalThis, "verdiktE2eMainLoopWatch", watch);
  });
}

async function resetMainLoop(app: ElectronApplication): Promise<void> {
  await app.evaluate(() => {
    Reflect.set(
      Reflect.get(globalThis, "verdiktE2eMainLoopWatch"),
      "longestGapMs",
      0,
    );
  });
}

async function longestMainLoopGap(app: ElectronApplication): Promise<number> {
  return app.evaluate(() => {
    const gap: unknown = Reflect.get(
      Reflect.get(globalThis, "verdiktE2eMainLoopWatch"),
      "longestGapMs",
    );
    return Number(gap);
  });
}

test.describe("what the host writes on stdout, read back from host.log", () => {
  test.skip(
    process.env.VERDIKT_E2E_EXECUTABLE !== undefined,
    "a packaged build turns NODE_OPTIONS off",
  );
  test.setTimeout(LINE_TIMEOUT_MS * 2);

  test("a hostile line does not freeze the main process", async () => {
    await withHostWriting(async ({ app, write, flush, hostLog }) => {
      await watchMainLoop(app);
      await flush("freeze-control");
      await resetMainLoop(app);

      await write(`${"aZ0-_".repeat(24 * 1024)}\n`);
      await flush("freeze-after");
      const gap = await longestMainLoopGap(app);

      expect(gap).toBeLessThan(FROZEN_MS);
      expect(hostLog()).toMatch(/\[TRUNCATED \d+\]/);
    });
  });

  test("the worst text kept under the limit does not freeze the main process", async () => {
    const worst = `${"aZ0-_".repeat(Math.floor((LINE_LIMIT - 8) / 5))} end\n`;
    expect(worst.length).toBeLessThanOrEqual(LINE_LIMIT);

    await withHostWriting(async ({ app, write, flush, hostLog }) => {
      await watchMainLoop(app);
      await flush("worst-control");
      await resetMainLoop(app);

      await write(worst);
      await flush("worst-after");
      const gap = await longestMainLoopGap(app);

      expect(hostLog()).toContain(" end");
      expect(gap).toBeLessThan(FROZEN_MS);
    });
  });

  test("a secret across the line limit never reaches host.log", async () => {
    const tail = "FAKE-TAIL-OF-THE-PASSWORD";
    const secret = `FAKE-HEAD-OF-THE-PASSWORD-${tail}`;
    const padding = "word ".repeat(
      Math.floor((LINE_LIMIT - 20 - "password=".length) / 5),
    );
    const prefix = `${padding}password=`;
    const line = `${prefix}${secret}${" more".repeat(200)}`;
    expect(prefix.length).toBeLessThan(LINE_LIMIT);
    expect(prefix.length + secret.length).toBeGreaterThan(LINE_LIMIT);

    await withHostWriting(async ({ write, flush, hostLog }) => {
      await write(line);
      await sleep(500);
      await write("\n");
      await flush("cut-after");

      expect(hostLog()).not.toContain(tail);
    });
  });

  test("a JSON line loses its secrets and stays JSON", async () => {
    const secret = "FAKE-JSON-PASSWORD";
    const line = JSON.stringify({
      level: "info",
      msg: "ordinary",
      password: secret,
      url: `postgres://app:${secret}@db.local/verdikt`,
    });

    await withHostWriting(async ({ write, flush, hostLog }) => {
      await write(`${line}\n`);
      await flush("json-after");

      expect(hostLog()).not.toContain(secret);
      for (const written of hostLog().trim().split("\n")) {
        expect(() => {
          JSON.parse(written);
        }).not.toThrow();
      }
      expect(hostLog()).toContain('"msg":"ordinary"');
    });
  });

  test("a complete line longer than the limit is cut", async () => {
    await withHostWriting(async ({ write, flush, hostLog }) => {
      await write(`${"word ".repeat(200_000)}\n`);
      await flush("long-after");

      const lengths = hostLog()
        .split("\n")
        .map((line) => line.length);
      expect(Math.max(...lengths)).toBeLessThan(LINE_LIMIT + 1024);
    });
  });

  test("a private key written over several lines never reaches host.log", async () => {
    const body = "FAKEPEMBODYFAKEPEMBODYFAKEPEMBODY";

    await withHostWriting(async ({ write, flush, hostLog }) => {
      await write(
        `boot\n-----BEGIN PRIVATE KEY-----\n${body}\n${body}\n-----END PRIVATE KEY-----\nafter the key\n`,
      );
      await flush("pem-after");

      expect(hostLog()).not.toContain(body);
      expect(hostLog()).toContain("after the key");
    });
  });

  test("an ordinary line arrives untouched", async () => {
    const line = "listening on http://127.0.0.1:4173/app in 12 ms";

    await withHostWriting(async ({ write, flush, hostLog }) => {
      await write(`${line}\n`);
      await flush("ordinary-after");

      expect(hostLog()).toContain(`"msg":"${line}"`);
    });
  });
});
