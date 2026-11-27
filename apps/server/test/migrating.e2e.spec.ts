import { randomUUIDv7 } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import { startPostgres } from "@repo/core/test-utils/postgres.container";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { OWNER_EMAIL, PASSWORD, signIn } from "./accounts-fixtures";
import { pokeRefusal } from "./poke-client";
import {
  MIGRATION_LOCK_ID,
  serverClient,
  useServerEnvironment,
} from "./server-under-test";

describe("a server whose migrations wait for another migrator", () => {
  let container: StartedPostgreSqlContainer;
  let otherMigrator: Client;
  let app: NestExpressApplication;
  let baseUrl: string;
  let startup: Promise<void>;

  beforeAll(async () => {
    container = await startPostgres();
    otherMigrator = new Client({
      connectionString: container.getConnectionUri(),
    });
    await otherMigrator.connect();
    await otherMigrator.query(`select pg_advisory_lock(${MIGRATION_LOCK_ID})`);

    useServerEnvironment(container.getConnectionUri());
    const { createApp } = await import("~/app.factory");
    const { StartupService } = await import("~/startup/startup.service");
    app = await createApp();
    await app.listen(0, "127.0.0.1");
    baseUrl = await app.getUrl();
    startup = app.get(StartupService).run();
  });

  afterAll(async () => {
    await otherMigrator?.end();
    await app?.close();
    await container?.stop();
  });

  it("answers while it waits, and says its migrations are pending", async () => {
    const health = await fetch(`${baseUrl}/health`);

    expect(health.status).toBe(200);
    await expect(health.json()).resolves.toEqual({
      status: "up",
      migrations: "pending",
      firstAdmin: null,
    });
  });

  it("tells an app its compatibility while it waits", async () => {
    await expect(
      serverClient(baseUrl).compatibility.get(),
    ).resolves.toMatchObject({ server: { protocol: 1 } });
  });

  it("asks an app to retry a protected procedure later, before checking who calls", async () => {
    const response = await fetch(`${baseUrl}/api/v1/account`);

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("2");
    await expect(response.json()).resolves.toMatchObject({
      code: "SERVER.MIGRATING",
      data: { retryAfterSeconds: 2 },
    });
  });

  it("asks an app to retry a push of its mutations later", async () => {
    const response = await fetch(`${baseUrl}/api/v1/sync/push`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clientId: randomUUIDv7(), mutations: [] }),
    });

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("2");
    await expect(response.json()).resolves.toMatchObject({
      code: "SERVER.MIGRATING",
      data: { retryAfterSeconds: 2 },
    });
  });

  it("asks an app to retry a pull of the changes later", async () => {
    const response = await fetch(`${baseUrl}/api/v1/sync/pull`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ after: 0 }),
    });

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("2");
    await expect(response.json()).resolves.toMatchObject({
      code: "SERVER.MIGRATING",
      data: { retryAfterSeconds: 2 },
    });
  });

  it("asks an app to open its poke socket later, before the upgrade", async () => {
    await expect(pokeRefusal(baseUrl, { token: "any-token" })).resolves.toEqual(
      { status: 503, retryAfter: "2" },
    );
  });

  it("asks an app to retry a sign-in later", async () => {
    const response = await signIn({
      baseUrl,
      email: OWNER_EMAIL,
      password: PASSWORD,
    });

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("2");
    await expect(response.json()).resolves.toMatchObject({
      code: "SERVER.MIGRATING",
      data: { retryAfterSeconds: 2 },
    });
  });

  it("refuses a sign-in from a page of another site while it waits, before asking to retry", async () => {
    const response = await signIn({
      baseUrl,
      email: OWNER_EMAIL,
      password: PASSWORD,
      headers: { origin: "https://evil.example.com" },
    });

    expect(response.status).toBe(403);
    expect(response.headers.has("retry-after")).toBe(false);
    await expect(response.json()).resolves.toMatchObject({
      code: "AUTH.ORIGIN_REFUSED",
    });
  });

  it("still serves the page an invitation link opens", async () => {
    const response = await fetch(`${baseUrl}/invite/${"A".repeat(43)}`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^text\/html/);
  });

  it("is not ready while it waits, and says when to ask again", async () => {
    const ready = await fetch(`${baseUrl}/ready`);

    expect(ready.status).toBe(503);
    expect(ready.headers.get("retry-after")).toBe("2");
    expect(ready.headers.get("cache-control")).toBe("no-store");
    await expect(ready.json()).resolves.toMatchObject({ status: "down" });
  });

  it("becomes ready once the other migrator lets go", async () => {
    await otherMigrator.query(
      `select pg_advisory_unlock(${MIGRATION_LOCK_ID})`,
    );
    await startup;

    const ready = await fetch(`${baseUrl}/ready`);
    expect(ready.status).toBe(200);
    await expect(
      fetch(`${baseUrl}/health`).then((response) => response.json()),
    ).resolves.toEqual({
      status: "up",
      migrations: "up",
      firstAdmin: "awaited",
    });
  });
});
