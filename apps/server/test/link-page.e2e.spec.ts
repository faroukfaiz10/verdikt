import { request } from "node:http";

import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { useServerEnvironment } from "./server-under-test";

const UNREACHABLE_DATABASE = "postgres://verdikt:verdikt@127.0.0.1:1/verdikt";
const TOKEN = "k7Qm2x9RtVbA4nLpk7Qm2x9RtVbA4nLpk7Qm2x9RtVb";
const SERVER = encodeURIComponent("http://localhost:3000");
const TASK_ID = "0192f0a1-7c3e-7b2a-9c1d-3e4f5a6b7c8d";
const OTHER_TASK_ID = "0192f0a1-7c3e-7b2a-9c1d-3e4f5a6b7c8e";
const PLAN = ".verdikt/tasks/speed-up/plan.md";
const PAGE_HEADERS = [
  ["referrer-policy", "no-referrer"],
  ["cache-control", "no-store"],
  ["x-robots-tag", "noindex"],
  ["x-frame-options", "DENY"],
  ["x-content-type-options", "nosniff"],
] as const;

function docLinkOf(
  scheme: string,
  { taskId, path }: { taskId: string; path: string },
): string {
  const query = new URLSearchParams({
    server: "http://localhost:3000",
    task: taskId,
    path,
  });
  return `${scheme}://doc?${query.toString()}`;
}

async function startServer(
  environment: Record<string, string>,
): Promise<{ app: NestExpressApplication; baseUrl: string }> {
  useServerEnvironment(UNREACHABLE_DATABASE, environment);
  vi.resetModules();
  const { createApp } = await import("~/app.factory");
  const app = await createApp();
  await app.listen(0, "127.0.0.1");
  return { app, baseUrl: await app.getUrl() };
}

function statusOfRawPath(baseUrl: string, path: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const { hostname, port } = new URL(baseUrl);
    const sent = request({ hostname, port, path }, (response) => {
      response.resume();
      resolve(response.statusCode ?? 0);
    });
    sent.on("error", reject);
    sent.end();
  });
}

function linksOf(html: string): string[] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((match) =>
    (match[1] ?? "").replaceAll("&amp;", "&"),
  );
}

describe("the page a link opens, served without the database", () => {
  let app: NestExpressApplication;
  let baseUrl: string;

  beforeAll(async () => {
    ({ app, baseUrl } = await startServer({ VERDIKT_APP_CHANNEL: "test" }));
  });

  afterAll(async () => {
    await app?.close();
  });

  it("invites to the organization and hands the token to the app of its channel", async () => {
    const response = await fetch(`${baseUrl}/invite/${TOKEN}`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^text\/html/);
    const html = await response.text();
    expect(html).toContain("<h1>Join Northwind on Verdikt</h1>");
    expect(html).toContain(
      "This link works once. Opening this page does not use it.",
    );
    expect(linksOf(html)).toEqual([
      `verdikt-test://join?server=${SERVER}&token=${TOKEN}`,
      `verdikt://join?server=${SERVER}&token=${TOKEN}`,
      `verdikt-beta://join?server=${SERVER}&token=${TOKEN}`,
      `verdikt-dev://join?server=${SERVER}&token=${TOKEN}`,
    ]);
    expect(html).toContain(
      `window.location.href="verdikt-test://join?server=${SERVER}&token=${TOKEN}"`,
    );
  });

  it("keeps the page out of referrers, caches, search engines and frames", async () => {
    const response = await fetch(`${baseUrl}/invite/${TOKEN}`);

    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("content-security-policy")).toMatch(
      /^default-src 'none'; script-src 'sha256-[A-Za-z0-9+/=]+'; style-src 'sha256-[A-Za-z0-9+/=]+'/,
    );
  });

  it("opens the reset of a password on the reset route", async () => {
    const response = await fetch(`${baseUrl}/reset/${TOKEN}`);

    const html = await response.text();
    expect(html).toContain("<h1>Choose a new Verdikt password</h1>");
    expect(linksOf(html)[0]).toBe(
      `verdikt-test://reset?server=${SERVER}&token=${TOKEN}`,
    );
  });

  it.each([
    ["too short", "abc"],
    ["not base64url", `${"A".repeat(42)}!`],
  ])("answers a token %s with 404", async (_case, token) => {
    const response = await fetch(
      `${baseUrl}/invite/${encodeURIComponent(token)}`,
    );

    expect(response.status).toBe(404);
  });

  describe("the page of a document link", () => {
    it("opens the document in the app of its channel, with no session and no organization", async () => {
      const response = await fetch(`${baseUrl}/d/${TASK_ID}/${PLAN}`);

      expect(response.status).toBe(200);
      for (const [name, value] of PAGE_HEADERS) {
        expect(response.headers.get(name)).toBe(value);
      }
      expect(response.headers.get("content-security-policy")).toMatch(
        /^default-src 'none'; script-src 'sha256-/,
      );
      expect(response.headers.get("set-cookie")).toBeNull();
      const html = await response.text();
      expect(html).toContain("<h1>Open this document in Verdikt</h1>");
      expect(html).not.toContain("Northwind");
      expect(html).not.toContain("This link works once");
      expect(linksOf(html)).toEqual([
        docLinkOf("verdikt-test", { taskId: TASK_ID, path: PLAN }),
        docLinkOf("verdikt", { taskId: TASK_ID, path: PLAN }),
        docLinkOf("verdikt-beta", { taskId: TASK_ID, path: PLAN }),
        docLinkOf("verdikt-dev", { taskId: TASK_ID, path: PLAN }),
      ]);
    });

    it("serves the same page for any task, but for its link", async () => {
      const [one, other] = await Promise.all(
        [TASK_ID, OTHER_TASK_ID].map(async (taskId) =>
          (await fetch(`${baseUrl}/d/${taskId}/${PLAN}`)).text(),
        ),
      );

      expect(other).toBe((one ?? "").replaceAll(TASK_ID, OTHER_TASK_ID));
    });

    it("decodes each segment and escapes what the path holds", async () => {
      const path = 'notes/a "b" <i>.md';
      const response = await fetch(
        `${baseUrl}/d/${TASK_ID}/notes/${encodeURIComponent('a "b" <i>.md')}`,
      );

      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).not.toContain("<i>");
      expect(linksOf(html)[0]).toBe(
        docLinkOf("verdikt-test", { taskId: TASK_ID, path }),
      );
    });

    it.each([
      ["an id that is not a uuid", `/d/abc/${PLAN}`],
      ["a dot-dot segment", `/d/${TASK_ID}/notes/%2E%2E/plan.md`],
      ["a slash encoded inside a segment", `/d/${TASK_ID}/notes%2Fplan.md`],
      ["a file that is not a document", `/d/${TASK_ID}/notes/plan.txt`],
      ["an empty segment", `/d/${TASK_ID}/notes//plan.md`],
      ["no path", `/d/${TASK_ID}/`],
    ])("answers %s with 404", async (_case, path) => {
      expect(await statusOfRawPath(baseUrl, path)).toBe(404);
    });
  });

  describe("in production", () => {
    let production: NestExpressApplication;
    let productionUrl: string;

    beforeAll(async () => {
      ({ app: production, baseUrl: productionUrl } = await startServer({
        NODE_ENV: "production",
        VERDIKT_APP_CHANNEL: "test",
      }));
    });

    afterAll(async () => {
      await production?.close();
    });

    it("opens the stable app and offers the beta, never test or dev", async () => {
      const html = await (
        await fetch(`${productionUrl}/invite/${TOKEN}`)
      ).text();

      expect(linksOf(html)).toEqual([
        `verdikt://join?server=${SERVER}&token=${TOKEN}`,
        `verdikt-beta://join?server=${SERVER}&token=${TOKEN}`,
      ]);
    });

    it("opens a document in the stable app and offers the beta, never test or dev", async () => {
      const html = await (
        await fetch(`${productionUrl}/d/${TASK_ID}/${PLAN}`)
      ).text();

      expect(linksOf(html)).toEqual([
        docLinkOf("verdikt", { taskId: TASK_ID, path: PLAN }),
        docLinkOf("verdikt-beta", { taskId: TASK_ID, path: PLAN }),
      ]);
    });
  });
});
