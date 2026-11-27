import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { useServerEnvironment } from "./server-under-test";

const NOBODY_LISTENS = "postgres://verdikt:verdikt@127.0.0.1:1/verdikt";

describe("a server whose database cannot be reached", () => {
  let app: NestExpressApplication;
  let baseUrl: string;
  let startup: Promise<"settled">;
  let isComplete: () => boolean;

  beforeAll(async () => {
    useServerEnvironment(NOBODY_LISTENS, { LOG_LEVEL: "error" });
    const { createApp } = await import("~/app.factory");
    const { StartupService } = await import("~/startup/startup.service");
    app = await createApp();
    await app.listen(0, "127.0.0.1");
    baseUrl = await app.getUrl();
    const service = app.get(StartupService);
    isComplete = () => service.isComplete();
    startup = service.run().then(() => "settled" as const);
  });

  afterAll(async () => {
    await app?.close();
  });

  it("stays up and answers its liveness route", async () => {
    const health = await fetch(`${baseUrl}/health`);

    expect(health.status).toBe(200);
    await expect(health.json()).resolves.toMatchObject({
      status: "up",
      migrations: "pending",
    });
  });

  it("says it is not ready, and when to ask again", async () => {
    const ready = await fetch(`${baseUrl}/ready`);

    expect(ready.status).toBe(503);
    expect(ready.headers.get("retry-after")).toBe("2");
  });

  it("keeps trying to start instead of giving up", async () => {
    const settled = await Promise.race([
      startup,
      new Promise<"trying">((resolve) => {
        setTimeout(() => resolve("trying"), 2500);
      }),
    ]);

    expect(settled).toBe("trying");
  });

  it("stops trying, without failing, once it shuts down", async () => {
    await app.close();

    await expect(startup).resolves.toBe("settled");
    expect(isComplete()).toBe(false);
  });
});
