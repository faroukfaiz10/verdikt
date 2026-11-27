import { createServer } from "node:net";

import { startPostgres } from "@repo/core/test-utils/postgres.container";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  AccountsFixtures,
  OWNER_EMAIL,
  PASSWORD,
  tokenOf,
} from "./accounts-fixtures";
import { BuiltServer, assertBuilt, runCli } from "./built-server";
import { databaseUrlFor, serverClient } from "./server-under-test";

const COMMAND = ["first-admin-link"];

const LINK_LINE = /^http:\/\/localhost:\d+\/invite\/[A-Za-z0-9_-]{43}\n$/;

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

describe("node dist/cli.js first-admin-link", () => {
  let container: StartedPostgreSqlContainer;
  let databaseUrl: string;
  let fixtures: AccountsFixtures;
  let running: BuiltServer | null = null;

  async function start(): Promise<BuiltServer> {
    const server = new BuiltServer({
      databaseUrl,
      port: await freePort(),
      logLevel: "info",
    });
    running = server;
    await server.firstAnswer("/ready");
    return server;
  }

  async function stop(server: BuiltServer): Promise<void> {
    await server.stop();
    running = null;
  }

  beforeAll(async () => {
    assertBuilt();
    container = await startPostgres();
    databaseUrl = container.getConnectionUri();
    fixtures = new AccountsFixtures(databaseUrl);
  });

  afterAll(async () => {
    await running?.stop();
    await container?.stop();
  });

  it("refuses, on stderr with code 1, while the database waits for its migrations", async () => {
    await fixtures.query("create database unmigrated");

    const run = await runCli({
      databaseUrl: databaseUrlFor(databaseUrl, "unmigrated"),
      args: COMMAND,
    });

    expect(run).toMatchObject({ code: 1, stdout: "" });
    expect(run.stderr).toContain("The database has migrations to apply");
  });

  it("fails with code 1, and says why on stderr, when the database is out of reach", async () => {
    const run = await runCli({
      databaseUrl: "postgres://nobody@127.0.0.1:1/unreachable",
      args: COMMAND,
    });

    expect(run).toMatchObject({ code: 1, stdout: "" });
    expect(run.stderr).toContain("Could not issue a first admin link");
  });

  it("names its command when it is given another one", async () => {
    const run = await runCli({ databaseUrl, args: ["make-me-admin"] });

    expect(run).toMatchObject({ code: 1, stdout: "" });
    expect(run.stderr).toContain("first-admin-link");
  });

  describe("on a server that has no owner yet", () => {
    let earlier: string;
    let issued: string;

    beforeAll(async () => {
      const server = await start();
      await stop(server);
      [earlier = ""] = [
        ...server.output().matchAll(/\/invite\/([A-Za-z0-9_-]{43})/g),
      ].map((match) => match[1] ?? "");
      const run = await runCli({ databaseUrl, args: COMMAND });
      if (!/^[A-Za-z0-9_-]{43}$/.test(earlier) || run.code !== 0) {
        throw new Error(
          `no first admin link to replace, or none issued:\n${server.output()}\n${run.stderr}`,
        );
      }
      issued = run.stdout;
    });

    it("writes the new link alone on stdout, built on the public URL", () => {
      expect(issued).toMatch(LINK_LINE);
      expect(tokenOf(issued.trim())).not.toBe(earlier);
    });

    it("revokes the link it replaces, and lets the new one make the owner once", async () => {
      const server = await start();
      const anonymous = serverClient(server.baseUrl);
      const acceptance = {
        email: OWNER_EMAIL,
        password: PASSWORD,
        deviceName: "Mac",
        appVersion: "0.1.0",
      };

      await expect(
        anonymous.links.accept({ ...acceptance, token: earlier }),
      ).rejects.toMatchObject({ code: "LINK.EXPIRED" });
      await expect(
        anonymous.links.accept({
          ...acceptance,
          token: tokenOf(issued.trim()),
        }),
      ).resolves.toMatchObject({ member: { role: "owner" } });
      await expect(
        anonymous.links.accept({
          ...acceptance,
          token: tokenOf(issued.trim()),
        }),
      ).rejects.toMatchObject({ code: "LINK.USED" });
      await stop(server);
    });

    it("refuses, on stderr with code 1, once an owner exists", async () => {
      const run = await runCli({ databaseUrl, args: COMMAND });

      expect(run).toMatchObject({ code: 1, stdout: "" });
      expect(run.stderr).toContain("This server already has an owner");
      await expect(
        fixtures.query(
          "select id from link where kind = 'first-admin' and consumed_at is null and revoked_at is null",
        ),
      ).resolves.toEqual([]);
    });
  });
});
