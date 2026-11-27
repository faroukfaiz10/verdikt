import { suite } from "../../kit/cases.js";
import {
  createSynced,
  inDb,
  plantDb,
  syncedMigration,
  up,
} from "./db-sandbox.js";
import { syncedColumnTypeIsPortable as rule } from "./synced-column-type-is-portable.js";

const postgres = inDb("postgres/migrations/0001-create-note.ts");
const sqlite = inDb("sqlite/migrations/0001-create-note.ts");
const inTree = plantDb({
  "postgres/migrations/0001-create-note.ts": syncedMigration(
    up(...createSynced("postgres", "note")),
  ),
});
const column = (type) => `.addColumn("field", ${type})`;
const synced = (dialect, type) =>
  syncedMigration(up(...createSynced(dialect, "note", column(type))));
const says = (type, why) =>
  new RegExp(
    `A column of the synced table \`note\` has a type that exists on both SQLite and Postgres.*\`${type}\` ${why}`,
  );

const onPostgres = [
  `"text"`,
  `"integer"`,
  `"bigint"`,
  `"boolean"`,
  `"double precision"`,
];
const onSqlite = [`"text"`, `"integer"`, `"real"`];
const refusedByStrict = [`"bigint"`, `"boolean"`, `"double precision"`];

suite(rule, {
  accepts: [
    ...onPostgres.map((type) => ({
      title: `${type} on Postgres`,
      file: postgres,
      source: synced("postgres", type),
    })),
    ...onSqlite.map((type) => ({
      title: `${type} on SQLite`,
      file: sqlite,
      source: synced("sqlite", type),
    })),
    {
      title: "timestamptz on Postgres",
      file: postgres,
      source: synced("postgres", `"timestamptz"`),
    },
    {
      title: "jsonb on Postgres",
      file: postgres,
      source: synced("postgres", `"jsonb"`),
    },
    {
      title: "a varchar on a local table",
      file: postgres,
      source: syncedMigration(
        up(
          `await db.schema.createTable("cache").addColumn("key", "varchar(40)").execute();`,
        ),
      ),
    },
    {
      title: "a serial on a synced table, left to ids-are-minted-by-the-app",
      file: postgres,
      source: synced("postgres", `"serial"`),
    },
  ],
  rejects: [
    ...refusedByStrict.map((type) => ({
      title: `${type} on SQLite, which a STRICT table refuses`,
      file: sqlite,
      source: synced("sqlite", type),
      problems: [
        {
          says: says(
            type.replaceAll(`"`, ""),
            "is refused by a `STRICT` table.*write `integer`.*`real`",
          ),
        },
      ],
    })),
    {
      title: "a numeric on SQLite",
      file: sqlite,
      source: synced("sqlite", `"numeric"`),
      problems: [
        {
          says: says(
            "numeric",
            "stores numbers with a different precision.*`real` on SQLite",
          ),
        },
      ],
    },
    {
      title: "a timestamp without time zone",
      file: postgres,
      source: synced("postgres", `"timestamp"`),
      problems: [{ says: says("timestamp", "drops the time zone"), line: 5 }],
    },
    {
      title: "an array",
      file: postgres,
      source: synced("postgres", `"text[]"`),
      problems: [{ says: says("text\\[\\]", "is an array") }],
    },
    {
      title: "a varchar",
      file: postgres,
      source: synced("postgres", `"varchar(40)"`),
      problems: [{ says: says("varchar\\(40\\)", "is a bounded string") }],
    },
    {
      title: "a char",
      file: sqlite,
      source: synced("sqlite", `"char(2)"`),
      problems: [{ says: says("char\\(2\\)", "is a bounded string") }],
    },
    {
      title: "json on Postgres",
      file: postgres,
      source: synced("postgres", `"json"`),
      problems: [{ says: says("json", "keeps duplicate keys.*use `jsonb`") }],
    },
    {
      title: "jsonb on SQLite",
      file: sqlite,
      source: synced("sqlite", `"jsonb"`),
      problems: [
        {
          says: says(
            "jsonb",
            "has no SQLite type: SQLite gives it numeric affinity",
          ),
        },
      ],
    },
    {
      title: "timestamptz on SQLite",
      file: sqlite,
      source: synced("sqlite", `"timestamptz"`),
      problems: [
        {
          says: says(
            "timestamptz",
            "has no SQLite type; store the instant as ISO-8601",
          ),
        },
      ],
    },
    {
      title: "a float4",
      file: postgres,
      source: synced("postgres", `"real"`),
      problems: [
        { says: says("real", "stores numbers with a different precision") },
      ],
    },
    {
      title: "a uuid",
      file: postgres,
      source: synced("postgres", `"uuid"`),
      problems: [{ says: says("uuid", "exists only on Postgres") }],
    },
    {
      title: "a type written as raw SQL",
      file: postgres,
      source: synced("postgres", "sql`citext`"),
      problems: [{ says: /Write the type as one of these literals/ }],
    },
    {
      title: "a column added before the helper's columns",
      file: postgres,
      source: syncedMigration(
        up(
          `await new SyncedTableColumns("postgres").addTo(db.schema.createTable("note").addColumn("tags", "text[]")).execute();`,
          `await new SyncedTableColumns("postgres").createSyncIndex(db.schema, "note").execute();`,
        ),
      ),
      problems: [{ says: says("text\\[\\]", "is an array") }],
    },
    {
      title: "a column added later to a table an earlier migration synced",
      file: inTree("postgres/migrations/0002-add-note-due.ts"),
      source: syncedMigration(
        up(
          `await db.schema.alterTable("note").addColumn("due", "date").execute();`,
        ),
      ),
      problems: [{ says: says("date", "is not one of them") }],
    },
    {
      title: "a synced column changed to a type of one side only",
      file: inTree("postgres/migrations/0002-retype-note-owner.ts"),
      source: syncedMigration(
        up(
          `await db.schema.alterTable("note").alterColumn("owner", (column) => column.setDataType("uuid")).execute();`,
        ),
      ),
      problems: [{ says: says("uuid", "exists only on Postgres") }],
    },
  ],
});
