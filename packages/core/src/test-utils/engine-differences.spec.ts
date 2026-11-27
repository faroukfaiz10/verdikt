import type { DatabaseDialectPort } from "@repo/core/modules/database/adapters/database-dialect/database-dialect.port";
import { InMemoryDatabaseDialectAdapter } from "@repo/core/modules/database/adapters/database-dialect/in-memory-database-dialect.adapter";
import { PostgresDatabaseDialectAdapter } from "@repo/core/modules/database/adapters/database-dialect/postgres-database-dialect.adapter";
import { FakeLoggerAdapter } from "@repo/core/modules/logging/adapters/logger/fake-logger.adapter";
import { startPostgres } from "@repo/core/test-utils/postgres.container";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { Kysely } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

interface Item {
  id: string;
}

interface Tables {
  item: Item;
}

const SQLITE_VARIABLE_LIMIT = 32_766;

async function on<Result>(
  dialect: DatabaseDialectPort,
  use: (db: Kysely<Tables>) => Promise<Result>,
): Promise<Result> {
  const db = new Kysely<Tables>({
    dialect: dialect.createDialect(new FakeLoggerAdapter()),
  });
  try {
    await db.schema.dropTable("item").ifExists().execute();
    await db.schema
      .createTable("item")
      .addColumn("id", "text", (column) => column.primaryKey().notNull())
      .execute();
    await db
      .insertInto("item")
      .values([{ id: "a" }, { id: "b" }])
      .execute();
    return await use(db);
  } finally {
    await db.destroy();
  }
}

function ids(count: number): string[] {
  return Array.from({ length: count }, (_, at) => `id-${String(at)}`);
}

function countItems(db: Kysely<Tables>): Promise<unknown> {
  return db
    .selectFrom("item")
    .select((select) => select.fn.countAll().as("count"))
    .executeTakeFirstOrThrow()
    .then((row) => row.count);
}

function insertTwiceThenRead(db: Kysely<Tables>): Promise<unknown> {
  return db.transaction().execute(async (trx) => {
    await trx
      .insertInto("item")
      .values({ id: "a" })
      .execute()
      .catch(() => null);
    return trx.selectFrom("item").select("id").orderBy("id").execute();
  });
}

function readIn(db: Kysely<Tables>, count: number): Promise<unknown> {
  return db
    .selectFrom("item")
    .select("id")
    .where("id", "in", ids(count))
    .execute();
}

describe("what the two databases do differently, which code read on both must allow for", () => {
  let container: StartedPostgreSqlContainer;
  let postgres: () => DatabaseDialectPort;

  beforeAll(async () => {
    container = await startPostgres();
    const connectionString = container.getConnectionUri();
    postgres = () => new PostgresDatabaseDialectAdapter({ connectionString });
  });

  afterAll(async () => {
    await container?.stop();
  });

  it("count() is a number on SQLite but a string on Postgres, so a reader converts it", async () => {
    await expect(
      on(new InMemoryDatabaseDialectAdapter(), countItems),
    ).resolves.toBe(2);
    await expect(on(postgres(), countItems)).resolves.toBe("2");
  });

  it("a failed statement leaves a SQLite transaction usable but aborts a Postgres one unless a savepoint wraps it", async () => {
    await expect(
      on(new InMemoryDatabaseDialectAdapter(), insertTwiceThenRead),
    ).resolves.toEqual([{ id: "a" }, { id: "b" }]);
    await expect(on(postgres(), insertTwiceThenRead)).rejects.toThrow(
      /current transaction is aborted/,
    );
  });

  it(`SQLite refuses an in list past ${String(SQLITE_VARIABLE_LIMIT)} values, which Postgres still takes, so a long list is cut in chunks`, async () => {
    await expect(
      on(new InMemoryDatabaseDialectAdapter(), (db) =>
        readIn(db, SQLITE_VARIABLE_LIMIT),
      ),
    ).resolves.toEqual([]);
    await expect(
      on(new InMemoryDatabaseDialectAdapter(), (db) =>
        readIn(db, SQLITE_VARIABLE_LIMIT + 1),
      ),
    ).rejects.toThrow(/too many SQL variables/);
    await expect(
      on(postgres(), (db) => readIn(db, SQLITE_VARIABLE_LIMIT + 1)),
    ).resolves.toEqual([]);
  });
});
