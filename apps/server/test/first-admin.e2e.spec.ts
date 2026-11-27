import { createServer } from "node:net";

import { startPostgres } from "@repo/core/test-utils/postgres.container";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AccountsFixtures, PASSWORD } from "./accounts-fixtures";
import { BuiltServer, assertBuilt } from "./built-server";
import { serverClient } from "./server-under-test";

const FIRST_ADMIN_URL = /http:\/\/localhost:\d+\/invite\/([A-Za-z0-9_-]{43})/g;

function firstAdminTokens(output: string): string[] {
  return [...output.matchAll(FIRST_ADMIN_URL)].map((match) => match[1] ?? "");
}

interface LinkRow {
  kind: string;
  role: string;
  revoked_at: Date | null;
  consumed_at: Date | null;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port =
        typeof address === "object" && address !== null ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

describe("the first admin link of a fresh server", () => {
  let container: StartedPostgreSqlContainer;
  let fixtures: AccountsFixtures;
  let running: BuiltServer | null = null;

  async function start(): Promise<BuiltServer> {
    const server = new BuiltServer({
      databaseUrl: container.getConnectionUri(),
      port: await freePort(),
      logLevel: "info",
    });
    running = server;
    await server.firstAnswer("/ready");
    return server;
  }

  async function startAndStop(): Promise<string> {
    const server = await start();
    await server.stop();
    running = null;
    return server.output();
  }

  function links(): Promise<LinkRow[]> {
    return fixtures.query<LinkRow>(
      "select kind, role, revoked_at, consumed_at from link order by created_at",
    );
  }

  beforeAll(async () => {
    assertBuilt();
    container = await startPostgres();
    fixtures = new AccountsFixtures(container.getConnectionUri());
  });

  afterAll(async () => {
    await running?.stop();
    await container?.stop();
  });

  it("is written once to the logs, after the migrations, for an owner", async () => {
    const output = await startAndStop();

    expect(firstAdminTokens(output)).toHaveLength(1);
    expect(output.indexOf("database migrated")).toBeLessThan(
      output.search(FIRST_ADMIN_URL),
    );
    await expect(links()).resolves.toEqual([
      {
        kind: "first-admin",
        role: "owner",
        revoked_at: null,
        consumed_at: null,
      },
    ]);
  });

  it("is neither revoked nor issued again by the next start", async () => {
    const output = await startAndStop();

    expect(firstAdminTokens(output)).toEqual([]);
    expect(output).toContain("A first admin link is waiting");
    expect(output).toContain(
      "docker compose exec server node dist/cli.js first-admin-link",
    );
    await expect(links()).resolves.toEqual([
      {
        kind: "first-admin",
        role: "owner",
        revoked_at: null,
        consumed_at: null,
      },
    ]);
  });

  describe("once it expired", () => {
    let token: string;

    beforeAll(async () => {
      await fixtures.query(
        "update link set expires_at = now() - interval '1 minute'",
      );
      const output = await startAndStop();
      token = firstAdminTokens(output)[0] ?? "";
    });

    it("is replaced by a new one, and the old one revoked", async () => {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      const rows = await links();
      expect(rows).toHaveLength(2);
      expect(rows[0]?.revoked_at).toBeInstanceOf(Date);
      expect(rows[1]).toMatchObject({ revoked_at: null, consumed_at: null });
    });

    it("lets exactly one of ten parallel acceptances in, as the owner", async () => {
      const server = await start();
      const client = serverClient(server.baseUrl);
      await expect(
        fetch(`${server.baseUrl}/health`).then((response) => response.json()),
      ).resolves.toMatchObject({ firstAdmin: "awaited" });

      const attempts = await Promise.allSettled(
        Array.from({ length: 10 }, (_, attempt) =>
          client.links.accept({
            token,
            email: `owner-${attempt}@example.com`,
            password: PASSWORD,
            deviceName: "Mac",
            appVersion: "0.1.0",
          }),
        ),
      );

      const winners = attempts.filter(
        (attempt) => attempt.status === "fulfilled",
      );
      expect(winners).toHaveLength(1);
      expect(winners[0]?.value.member.role).toBe("owner");
      expect(
        attempts
          .filter((attempt) => attempt.status === "rejected")
          .map((attempt) => (attempt.reason as { code: string }).code),
      ).toEqual(Array.from({ length: 9 }, () => "LINK.USED"));
      await expect(
        fixtures.query("select role from auth_user"),
      ).resolves.toEqual([{ role: "owner" }]);
      await expect(
        fetch(`${server.baseUrl}/health`).then((response) => response.json()),
      ).resolves.toMatchObject({ firstAdmin: "claimed" });
      await server.stop();
      running = null;
    });

    it("is not issued once an owner exists", async () => {
      const output = await startAndStop();

      expect(firstAdminTokens(output)).toEqual([]);
      expect(output).not.toContain("A first admin link is waiting");
      await expect(links()).resolves.toHaveLength(2);
    });
  });
});
