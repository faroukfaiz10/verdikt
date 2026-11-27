import type { ProcessService } from "@repo/core/modules/process/process.service";
import { HOST_ENV } from "@repo/host/host-protocol";
import {
  readTestEntries,
  startTestAgents,
  type TestServices,
} from "@repo/host/test-agents";
import Database from "better-sqlite3";
import { Kysely, sql, SqliteDialect } from "kysely";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("readTestEntries", () => {
  it("accepts an sql load beside agents and rejections", () => {
    const entries = [
      { sql: "select 1", every: 50 },
      { command: "/bin/sleep", args: ["1"], cwd: "/" },
      { reject: "boom", when: null },
    ];

    expect(readTestEntries(JSON.stringify(entries))).toEqual(entries);
  });

  it.each([
    { sql: 1, every: 50 },
    { sql: "select 1" },
    { sql: "select 1", every: -1 },
    { sql: "select 1", every: "often" },
  ])("refuses the sql load %j", (entry) => {
    expect(() => readTestEntries(JSON.stringify([entry]))).toThrow(
      `${HOST_ENV.testAgents} holds an invalid sql load`,
    );
  });

  it("refuses what is no known entry", () => {
    expect(() => readTestEntries(JSON.stringify([{ every: 50 }]))).toThrow(
      `${HOST_ENV.testAgents} holds an invalid agent`,
    );
  });
});

describe("startTestAgents with an sql load", () => {
  let db: Kysely<unknown>;
  let stopping: AbortController;
  let warnings: string[];
  let services: TestServices;

  beforeEach(() => {
    db = new Kysely({
      dialect: new SqliteDialect({ database: new Database(":memory:") }),
    });
    stopping = new AbortController();
    const ownWarnings: string[] = [];
    warnings = ownWarnings;
    services = {
      processes: {} as ProcessService,
      database: db,
      logger: { warn: (message) => ownWarnings.push(message) },
      stopping: stopping.signal,
    };
  });

  afterEach(async () => {
    stopping.abort();
    await db.destroy();
  });

  async function hits(): Promise<number> {
    const { rows } = await sql<{
      count: number;
    }>`select count(*) as count from hits`.execute(db);
    return rows[0]?.count ?? 0;
  }

  it("fails when the first query fails", async () => {
    await expect(
      startTestAgents(
        services,
        JSON.stringify([{ sql: "insert into missing values (1)", every: 1 }]),
      ),
    ).rejects.toThrow("no such table: missing");
  });

  it("keeps querying after a query fails, and says so", async () => {
    await sql`create table hits (x integer)`.execute(db);
    await startTestAgents(
      services,
      JSON.stringify([{ sql: "insert into hits values (1)", every: 1 }]),
    );
    await sql`drop table hits`.execute(db);
    await vi.waitFor(() => {
      expect(warnings).toContain("test load query failed");
    });

    await sql`create table hits (x integer)`.execute(db);

    await vi.waitFor(async () => {
      expect(await hits()).toBeGreaterThan(0);
    });
  });
});
