import {
  SYNCED_TABLE_COLUMNS,
  type SyncedTable,
  SyncedTableColumns,
  VISIBILITY,
} from "@repo/db/synced-table/synced-table";
import { ColumnConversionPlugin } from "@repo/db/table-columns/table-columns";
import Database from "better-sqlite3";
import { Kysely, SqliteDialect, sql } from "kysely";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

interface NoteTable extends SyncedTable {
  body: string;
}

interface TestDatabase {
  note: NoteTable;
}

describe("SyncedTableColumns", () => {
  let db: Kysely<TestDatabase>;

  beforeEach(async () => {
    db = new Kysely<TestDatabase>({
      dialect: new SqliteDialect({ database: new Database(":memory:") }),
      plugins: [
        new ColumnConversionPlugin("sqlite", {
          note: {
            ...SYNCED_TABLE_COLUMNS,
            body: { kind: "text", nullable: false, optional: false },
          },
        }),
      ],
    });
    await new SyncedTableColumns("sqlite")
      .addTo(db.schema.createTable("note"))
      .addColumn("body", "text", (column) => column.notNull())
      .execute();
    await new SyncedTableColumns("sqlite")
      .createSyncIndex(db.schema, "note")
      .execute();
  });

  afterEach(async () => {
    await db.destroy();
  });

  it("shares a row with the organisation unless told otherwise", async () => {
    await db
      .insertInto("note")
      .values({ id: "n1", org_id: "o1", owner: "u1", body: "hi" })
      .execute();

    const row = await db
      .selectFrom("note")
      .selectAll()
      .executeTakeFirstOrThrow();

    expect(row).toMatchObject({
      visibility: VISIBILITY.ORGANIZATION,
      deleted_at: null,
    });
    expect(row.created_at).toBeInstanceOf(Date);
    expect(row.created_at.getTime()).not.toBeNaN();
  });

  it("refuses a row without an id, which SQLite would otherwise accept", async () => {
    await expect(
      sql`insert into note (id, org_id, owner, body) values (null, 'o1', 'u1', 'hi')`.execute(
        db,
      ),
    ).rejects.toThrow(/NOT NULL constraint failed: note\.id/);
  });

  it("keeps a visibility a newer server may send, as it came", async () => {
    await sql`insert into note (id, org_id, owner, body, visibility) values ('n1', 'o1', 'u1', 'hi', 'public')`.execute(
      db,
    );

    const { rows } = await sql<{
      visibility: string;
    }>`select visibility from note`.execute(db);
    expect(rows).toEqual([{ visibility: "public" }]);
  });

  it("makes the table STRICT, so a value of the wrong type is refused instead of stored", async () => {
    const { rows } = await sql<{
      strict: number;
    }>`select strict from pragma_table_list where name = 'note'`.execute(db);

    expect(rows).toEqual([{ strict: 1 }]);
    await expect(
      sql`insert into note (id, org_id, owner, body, created_at) values ('n1', 'o1', 'u1', 'hi', x'00')`.execute(
        db,
      ),
    ).rejects.toThrow(
      /cannot store BLOB value in TEXT column note\.created_at/,
    );
  });

  it("indexes rows by organisation then last change, for sync to pull what changed since", async () => {
    const columns = await sql<{
      name: string;
    }>`select name from pragma_index_info('note_sync_index') order by seqno`.execute(
      db,
    );

    expect(columns.rows.map((column) => column.name)).toEqual([
      "org_id",
      "updated_at",
    ]);
  });
});
