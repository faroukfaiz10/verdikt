import { suite } from "../../kit/cases.js";
import { createNote, inDb, migration, up } from "./db-sandbox.js";
import { migrationExportsOnlyUp as rule } from "./migration-exports-only-up.js";

const file = inDb("sqlite/migrations/0001-create-note.ts");
const body = up(`await db.schema.dropTable("draft").execute();`);
const says = {
  shape:
    /Declare `up` as `export async function up\(db: Kysely<any>\): Promise<void>`: a migration is frozen in time/,
  missing: /has no `export async function up/,
  down: /Migrations are forward-only/,
  extra: /A migration exports only `export async function up/,
  exported: /is exported, but a migration exports only/,
  topLevel: /A migration runs nothing when it is imported/,
  type: /A migration exports no types/,
  ackShape: /`acknowledged` is an object literal of reasons/,
  ackKey:
    /`acknowledged` takes only the keys `destructive`, `rawSql` and `locking`/,
  ackReason:
    /`acknowledged\.(destructive|rawSql|locking)` must be a non-empty string/,
};

suite(rule, {
  accepts: [
    { title: "a migration that creates a table", file, source: createNote },
    {
      title: "a migration with its acknowledgement and a local helper",
      file,
      source: migration(
        'const tables = ["draft", "archive"];',
        "type Table = (typeof tables)[number];",
        `export const acknowledged = { destructive: "drafts were never released", rawSql: "SQLite has no builder for this" };`,
        body,
      ),
    },
    {
      title: "a locking acknowledgement",
      file,
      source: migration(
        `export const acknowledged = { locking: "the table holds a handful of rows" };`,
        body,
      ),
    },
    {
      title: "an acknowledgement checked with satisfies",
      file,
      source: migration(
        `export const acknowledged = { destructive: \`the table is empty\` } as const;`,
        body,
      ),
    },
    {
      title: "a file outside migrations",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: "export const sqliteMigrations = {};",
    },
  ],
  rejects: [
    {
      title: "a migration without up",
      file,
      source: migration("const unused = 1;"),
      problems: [{ says: says.missing, line: 1, column: 1 }],
    },
    ...[
      ["a sync up", "export function up(db: Kysely<any>): Promise<void> {}"],
      [
        "an up typed with the database types",
        "export async function up(db: Kysely<SqliteDatabase>): Promise<void> {}",
      ],
      [
        "an up typed unknown",
        "export async function up(db: Kysely<unknown>): Promise<void> {}",
      ],
      ["an untyped up", "export async function up(db) {}"],
      [
        "an up without return type",
        "export async function up(db: Kysely<any>) {}",
      ],
      [
        "an up returning a value",
        "export async function up(db: Kysely<any>): Promise<number> { return 1; }",
      ],
      [
        "an up with two parameters",
        "export async function up(db: Kysely<any>, extra: string): Promise<void> {}",
      ],
    ].map(([title, source]) => ({
      title,
      file,
      source: migration(source),
      problems: [{ says: says.shape, line: 3 }],
    })),
    {
      title: "an up declared as an arrow",
      file,
      source: migration(
        "export const up = async (db: Kysely<any>): Promise<void> => {};",
      ),
      problems: [
        { says: says.missing },
        { says: /Declare `up` as .*a function declaration/ },
      ],
    },
    {
      title: "a down function",
      file,
      source: migration(
        body,
        "export async function down(db: Kysely<any>): Promise<void> {}",
      ),
      problems: [{ says: says.down, line: 6 }],
    },
    {
      title: "a down exported by name",
      file,
      source: migration(
        body,
        "async function down(): Promise<void> {}",
        "export { down };",
      ),
      problems: [{ says: says.down, line: 7 }],
    },
    {
      title: "a down arrow",
      file,
      source: migration(
        body,
        "export const down = async (): Promise<void> => {};",
      ),
      problems: [{ says: says.down }],
    },
    {
      title: "another exported function, value, type and a default export",
      file,
      source: migration(
        body,
        "export function helper(): void {}",
        "export const tables = [];",
        "export type Table = string;",
        "export default up;",
      ),
      problems: [
        { says: says.exported, line: 6 },
        { says: /Keep this value unexported/, line: 7 },
        { says: says.type, line: 8 },
        { says: says.extra, line: 9 },
      ],
    },
    {
      title: "a re-export",
      file,
      source: migration(
        body,
        `export { sql } from "kysely";`,
        `export * from "kysely";`,
      ),
      problems: [{ says: says.extra }, { says: says.extra }],
    },
    {
      title: "code at the top level",
      file,
      source: migration(body, 'console.info("loaded");'),
      problems: [{ says: says.topLevel, line: 6 }],
    },
    {
      title: "an acknowledgement that is not an object of reasons",
      file,
      source: migration(`export const acknowledged = "drafts";`, body),
      problems: [{ says: says.ackShape }],
    },
    {
      title: "an empty acknowledgement",
      file,
      source: migration("export const acknowledged = {};", body),
      problems: [{ says: says.ackShape }],
    },
    {
      title: "an acknowledgement with an unknown key and empty reasons",
      file,
      source: migration(
        `export const acknowledged = { destructive: "  ", rawSql: reason, risky: "yes", ["raw" + "Sql"]: "x" };`,
        'const reason = "later";',
        body,
      ),
      problems: [
        { says: says.ackReason },
        { says: says.ackReason },
        { says: says.ackKey },
        { says: says.ackKey },
      ],
    },
  ],
});
