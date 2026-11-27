import { suite } from "../../kit/cases.js";
import { inDb, migration, up } from "./db-sandbox.js";
import { postgresLockingChangeIsAcknowledged as rule } from "./postgres-locking-change-is-acknowledged.js";

const file = inDb("postgres/migrations/0002-index-note.ts");
const sqliteFile = inDb("sqlite/migrations/0002-index-note.ts");
const acknowledged = `export const acknowledged = { locking: "the note table holds a handful of rows" };`;
const says = {
  index:
    /builds an index on a table that already exists.*CREATE INDEX CONCURRENTLY cannot run.*Create the index in the migration that creates the table, or first extend `DatabaseMigrator`.*`export const acknowledged = \{ locking: "why this is safe" \}`/,
  constraint:
    /adds a foreign key or check constraint on a table that already exists.*kysely's builder has no NOT VALID.*`validate constraint` in a later migration/,
  notNull:
    /sets NOT NULL on a table that already exists.*`check \(column is not null\) not valid`/,
  dataType:
    /changes a column's type on a table that already exists.*Expand and contract instead: add a new column, backfill it/,
  stale:
    /`acknowledged\.locking` acknowledges something this migration does not do/,
};

const createNote = `await db.schema.createTable("note").addColumn("id", "text").addColumn("body", "text").execute();`;

const indexLine = `await db.schema.createIndex("note_body_index").on("note").column("body").execute();`;

const locking = [
  ["index", indexLine],
  [
    "index",
    `await db.schema.createIndex("note_body_index").unique().on("public.note").columns(["body"]).execute();`,
  ],
  [
    "index",
    `await db.schema.alterTable("note").addUniqueConstraint("note_body_unique", ["body"]).execute();`,
  ],
  [
    "index",
    `await db.schema.alterTable("note").addPrimaryKeyConstraint("note_pk", ["id"]).execute();`,
  ],
  [
    "constraint",
    `await db.schema.alterTable("note").addForeignKeyConstraint("note_owner_fk", ["owner"], "person", ["id"]).execute();`,
  ],
  [
    "constraint",
    'await db.schema.alterTable("note").addCheckConstraint("note_body_check", sql`length(body) > 0`).execute();',
  ],
  [
    "notNull",
    `await db.schema.alterTable("note").alterColumn("body", (column) => column.setNotNull()).execute();`,
  ],
  [
    "dataType",
    `await db.schema.alterTable("note").alterColumn("body", (column) => column.setDataType("varchar(80)")).execute();`,
  ],
  [
    "index",
    "await sql`create index note_body_index on note (body)`.execute(db);",
  ],
  [
    "index",
    'await sql`CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS note_body_index ON ONLY "public"."note" (body)`.execute(db);',
  ],
  [
    "index",
    'await sql`create index on ${sql.table("note")} (body)`.execute(db);',
  ],
  [
    "constraint",
    "await sql`alter table note add constraint note_owner_fk foreign key (owner) references person (id)`.execute(db);",
  ],
  [
    "notNull",
    "await sql`alter table note alter column body set not null`.execute(db);",
  ],
  [
    "dataType",
    "await sql`alter table if exists note alter column body set data type varchar(80)`.execute(db);",
  ],
  [
    "dataType",
    `await sql.raw("alter table note alter body type integer").execute(db);`,
  ],
];

suite(rule, {
  accepts: [
    {
      title: "an index created with its table",
      file,
      source: migration(
        up(
          createNote,
          `await db.schema.createIndex("note_body_index").on("note").column("body").execute();`,
        ),
      ),
    },
    {
      title: "an index created with its table in raw SQL",
      file,
      source: migration(
        up(
          "await sql`create table if not exists note (id text, body text)`.execute(db);",
          "await sql`create index note_body_index on note (body)`.execute(db);",
        ),
      ),
    },
    {
      title: "constraints, NOT NULL and a type set on a table the file creates",
      file,
      source: migration(
        up(
          createNote,
          `await db.schema.alterTable("note").addForeignKeyConstraint("note_owner_fk", ["owner"], "person", ["id"]).execute();`,
          `await db.schema.alterTable("note").alterColumn("body", (column) => column.setNotNull()).execute();`,
          `await db.schema.alterTable("note").alterColumn("id", (column) => column.setDataType("varchar(80)")).execute();`,
        ),
      ),
    },
    {
      title: "a foreign key added NOT VALID, then validated",
      file,
      source: migration(
        up(
          "await sql`alter table note add constraint note_owner_fk foreign key (owner) references person (id) not valid`.execute(db);",
          "await sql`alter table note validate constraint note_owner_fk`.execute(db);",
        ),
      ),
    },
    {
      title: "changes that do not lock an existing table for long",
      file,
      source: migration(
        up(
          `await db.schema.alterTable("note").addColumn("title", "text").execute();`,
          `await db.schema.alterTable("note").alterColumn("body", (column) => column.dropNotNull()).execute();`,
          `await db.schema.alterTable("note").alterColumn("body", (column) => column.setDefault("")).execute();`,
          `await db.schema.alterTable("note").dropConstraint("note_owner_fk").execute();`,
          `await db.selectFrom("note").innerJoin("person", (join) => join.on("person.id", "=", "note.owner")).execute();`,
        ),
      ),
    },
    ...locking.map(([, line]) => ({
      title: `an acknowledged ${line}`,
      file,
      source: migration(acknowledged, up(line)),
    })),
    {
      title: "an index in a SQLite migration",
      file: sqliteFile,
      source: migration(up(indexLine)),
    },
    {
      title: "an index outside a migration",
      file: inDb("migrator/database-migrator.spec.ts"),
      source: indexLine,
    },
  ],
  rejects: [
    ...locking.map(([kind, line]) => ({
      title: `an unacknowledged ${line}`,
      file,
      source: migration(up(line)),
      problems: [{ says: says[kind], line: 4 }],
    })),
    {
      title: "an index on another table than the one the file creates",
      file,
      source: migration(
        up(
          createNote,
          `await db.schema.createIndex("person_name_index").on("person").column("name").execute();`,
        ),
      ),
      problems: [{ says: says.index, line: 5 }],
    },
    {
      title: "an index on a table named by an expression",
      file,
      source: migration(
        up(
          createNote,
          `await db.schema.createIndex("note_body_index").on(table).column("body").execute();`,
        ),
        `const table = "note";`,
      ),
      problems: [{ says: says.index, line: 5 }],
    },
    {
      title: "an acknowledgement of a migration that locks nothing",
      file,
      source: migration(acknowledged, up(createNote)),
      problems: [{ says: says.stale, line: 3 }],
    },
    {
      title: "a locking acknowledgement in a SQLite migration",
      file: sqliteFile,
      source: migration(acknowledged, up(indexLine)),
      problems: [{ says: says.stale, line: 3 }],
    },
  ],
});
