import {
  ColumnConversionPlugin,
  type DatabaseColumns,
  type TableColumns,
} from "@repo/db/table-columns/table-columns";
import Database from "better-sqlite3";
import { type ColumnType, Kysely, SqliteDialect, sql } from "kysely";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
} from "vitest";

interface NoteTable {
  id: string;
  body: string | null;
  pinned: ColumnType<boolean, boolean | undefined, boolean>;
  labels: { colour: string; tags: string[] };
  created_at: ColumnType<Date, Date | undefined, Date>;
  deleted_at: Date | null;
}

interface AuthorTable {
  id: string;
  joined_at: Date;
}

interface TestDatabase {
  note: NoteTable;
  author: AuthorTable;
}

const COLUMNS = {
  note: {
    id: { kind: "text", nullable: false, optional: false },
    body: { kind: "text", nullable: true, optional: true },
    pinned: { kind: "boolean", nullable: false, optional: true },
    labels: { kind: "json", nullable: false, optional: false },
    created_at: { kind: "timestamp", nullable: false, optional: true },
    deleted_at: { kind: "timestamp", nullable: true, optional: true },
  },
  author: {
    id: { kind: "text", nullable: false, optional: false },
    joined_at: { kind: "timestamp", nullable: false, optional: false },
  },
} as const satisfies DatabaseColumns<TestDatabase>;

const CREATED = new Date("2026-11-09T10:00:00.123Z");
const LABELS = { colour: "amber", tags: ["draft", "review"] };

describe("TableColumns", () => {
  it("derives the kind, nullability and insert optionality of every column", () => {
    expectTypeOf<TableColumns<NoteTable>>().toEqualTypeOf<{
      readonly id: {
        readonly kind: "text";
        readonly nullable: false;
        readonly optional: false;
      };
      readonly body: {
        readonly kind: "text";
        readonly nullable: true;
        readonly optional: true;
      };
      readonly pinned: {
        readonly kind: "boolean";
        readonly nullable: false;
        readonly optional: true;
      };
      readonly labels: {
        readonly kind: "json";
        readonly nullable: false;
        readonly optional: false;
      };
      readonly created_at: {
        readonly kind: "timestamp";
        readonly nullable: false;
        readonly optional: true;
      };
      readonly deleted_at: {
        readonly kind: "timestamp";
        readonly nullable: true;
        readonly optional: true;
      };
    }>();
  });

  it("refuses a description that forgets a table or lies about a column", () => {
    expectTypeOf<{ note: (typeof COLUMNS)["note"] }>().not.toExtend<
      DatabaseColumns<TestDatabase>
    >();
    expectTypeOf<{
      readonly id: { kind: "text"; nullable: false; optional: false };
      readonly joined_at: { kind: "text"; nullable: false; optional: false };
    }>().not.toExtend<TableColumns<AuthorTable>>();
  });

  it("gives no kind to a column mixing JSON with a bare value, which neither database could round-trip", () => {
    expectTypeOf<
      TableColumns<{ payload: string | string[] }>["payload"]["kind"]
    >().toBeNever();
    expectTypeOf<
      TableColumns<{ flag: boolean | { on: boolean } }>["flag"]["kind"]
    >().toBeNever();
  });
});

describe("ColumnConversionPlugin on SQLite", () => {
  let raw: Kysely<TestDatabase>;
  let db: Kysely<TestDatabase>;

  beforeEach(async () => {
    raw = new Kysely<TestDatabase>({
      dialect: new SqliteDialect({ database: new Database(":memory:") }),
    });
    db = raw.withPlugin(new ColumnConversionPlugin("sqlite", COLUMNS));
    await sql`create table note (id text primary key, body text, pinned integer not null default 0, labels text not null, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), deleted_at text)`.execute(
      raw,
    );
    await sql`create table author (id text primary key, joined_at text not null)`.execute(
      raw,
    );
  });

  afterEach(async () => {
    await raw.destroy();
  });

  async function insertNote(values: { id: string; pinned?: boolean }) {
    await db
      .insertInto("note")
      .values({ labels: LABELS, created_at: CREATED, ...values })
      .execute();
  }

  it("stores dates as ISO text, booleans as 0 or 1 and JSON as text", async () => {
    await insertNote({ id: "n1", pinned: true });

    const { rows } = await sql`select * from note`.execute(raw);

    expect(rows).toEqual([
      {
        id: "n1",
        body: null,
        pinned: 1,
        labels: JSON.stringify(LABELS),
        created_at: "2026-11-09T10:00:00.123Z",
        deleted_at: null,
      },
    ]);
  });

  it("gives back every column as its TypeScript type", async () => {
    await insertNote({ id: "n1", pinned: true });

    await expect(
      db.selectFrom("note").selectAll().executeTakeFirstOrThrow(),
    ).resolves.toEqual({
      id: "n1",
      body: null,
      pinned: true,
      labels: LABELS,
      created_at: CREATED,
      deleted_at: null,
    });
  });

  it("converts what a database default wrote", async () => {
    await db.insertInto("note").values({ id: "n1", labels: LABELS }).execute();

    const row = await db
      .selectFrom("note")
      .select(["pinned", "created_at"])
      .executeTakeFirstOrThrow();

    expect(row.pinned).toBe(false);
    expect(row.created_at).toBeInstanceOf(Date);
    expect(Number.isNaN(row.created_at.getTime())).toBe(false);
  });

  it("follows aliases, qualified columns and joined tables", async () => {
    await insertNote({ id: "n1", pinned: true });
    await db
      .insertInto("author")
      .values({ id: "n1", joined_at: CREATED })
      .execute();

    const row = await db
      .selectFrom("note as n")
      .innerJoin("author", "author.id", "n.id")
      .select(["n.pinned as isPinned", "author.joined_at", "n.labels", "body"])
      .executeTakeFirstOrThrow();

    expect(row).toEqual({
      isPinned: true,
      joined_at: CREATED,
      labels: LABELS,
      body: null,
    });
  });

  it("converts the rows an insert, an update and a delete return", async () => {
    const inserted = await db
      .insertInto("note")
      .values({ id: "n1", labels: LABELS, created_at: CREATED })
      .returningAll()
      .executeTakeFirstOrThrow();
    const updated = await db
      .updateTable("note")
      .set({ pinned: true, deleted_at: CREATED })
      .returning(["pinned", "deleted_at"])
      .executeTakeFirstOrThrow();
    const deleted = await db
      .deleteFrom("note")
      .returning("note.labels")
      .executeTakeFirstOrThrow();

    expect(inserted.created_at).toEqual(CREATED);
    expect(updated).toEqual({ pinned: true, deleted_at: CREATED });
    expect(deleted).toEqual({ labels: LABELS });
  });

  it("binds dates and booleans in a filter as SQLite stores them", async () => {
    await insertNote({ id: "n1", pinned: true });
    await insertNote({ id: "n2" });

    const pinned = await db
      .selectFrom("note")
      .select("id")
      .where("pinned", "=", true)
      .where("created_at", "in", [CREATED])
      .execute();

    expect(pinned).toEqual([{ id: "n1" }]);
  });

  it("leaves a computed column as the driver gives it", async () => {
    await insertNote({ id: "n1", pinned: true });

    const row = await db
      .selectFrom("note")
      .select((eb) => eb.fn.max("created_at").as("latest"))
      .executeTakeFirstOrThrow();

    expect(row).toEqual({ latest: "2026-11-09T10:00:00.123Z" });
  });

  it("leaves a table it does not know untouched", async () => {
    await sql`create table other (flag integer)`.execute(raw);
    await sql`insert into other (flag) values (1)`.execute(raw);

    const { rows } = await sql`select flag from other`.execute(db);

    expect(rows).toEqual([{ flag: 1 }]);
  });
});
