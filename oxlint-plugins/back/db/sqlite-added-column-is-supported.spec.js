import { suite } from "../../kit/cases.js";
import { inDb, migration, up } from "./db-sandbox.js";
import { sqliteAddedColumnIsSupported as rule } from "./sqlite-added-column-is-supported.js";

const file = inDb("sqlite/migrations/0002-add-note-title.ts");
const adding = (callback) =>
  migration(
    up(
      `await db.schema.alterTable("note").addColumn("title", "text", ${callback}).execute();`,
    ),
  );
const says = {
  notNull:
    /`notNull\(\)` needs a constant non-null `defaultTo\(\)` on an added column/,
  expression: /`defaultTo\(\)` here is an expression/,
  unique: /`unique\(\)` cannot be added to an existing table/,
  primaryKey: /`primaryKey\(\)` cannot be added/,
  autoIncrement: /`autoIncrement\(\)` cannot be added/,
  references: /`references\(\)` on an added column needs a NULL default/,
  stored: /a stored generated column cannot be added/,
};

suite(rule, {
  accepts: [
    ...[
      '(column) => column.notNull().defaultTo("")',
      "(column) => column.defaultTo(0).notNull()",
      "(column) => column.notNull().defaultTo(-1)",
      "(column) => column.notNull().defaultTo(false)",
      "(column) => column.notNull().defaultTo(`draft`)",
      '(column) => column.references("user.id").onDelete("set null")',
      '(column) => column.references("user.id").defaultTo(null)',
      "(column) => column.generatedAlwaysAs(sql`upper(body)`)",
      "(column) => column.check(sql`length(title) < 200`)",
      '(column) => { return column.defaultTo("untitled"); }',
    ].map((callback) => ({
      title: `the added column ${callback}`,
      file,
      source: adding(callback),
    })),
    {
      title: "a nullable column without a callback",
      file,
      source: migration(
        up(
          `await db.schema.alterTable("note").addColumn("title", "text").execute();`,
        ),
      ),
    },
    {
      title: "a key in a new table",
      file,
      source: migration(
        up(
          `await db.schema.createTable("note").addColumn("id", "text", (column) => column.primaryKey().notNull()).execute();`,
        ),
      ),
    },
    {
      title: "the same column on Postgres",
      file: inDb("postgres/migrations/0002-add-note-title.ts"),
      source: adding("(column) => column.notNull().unique()"),
    },
  ],
  rejects: [
    {
      title: "a NOT NULL column without a default",
      file,
      source: adding("(column) => column.notNull()"),
      problems: [{ says: says.notNull, line: 4 }],
    },
    {
      title: "a NOT NULL column defaulting to null",
      file,
      source: adding("(column) => column.notNull().defaultTo(null)"),
      problems: [{ says: says.notNull }],
    },
    {
      title: "a NOT NULL column with an expression default",
      file,
      source: adding(
        "(column) => column.notNull().defaultTo(sql`CURRENT_TIMESTAMP`)",
      ),
      problems: [{ says: says.expression }, { says: says.notNull }],
    },
    {
      title: "a default read from a variable",
      file,
      source: adding("(column) => column.defaultTo(fallback)"),
      problems: [{ says: says.expression }],
    },
    {
      title: "a unique, primary key and autoincrement column",
      file,
      source: adding(
        "(column) => column.primaryKey().autoIncrement().unique()",
      ),
      problems: [
        { says: says.unique },
        { says: says.primaryKey },
        { says: says.autoIncrement },
      ],
    },
    {
      title: "a reference with a non-null default",
      file,
      source: adding(
        '(column) => column.references("user.id").defaultTo("system")',
      ),
      problems: [{ says: says.references }],
    },
    {
      title: "a stored generated column",
      file,
      source: adding(
        "(column) => column.generatedAlwaysAs(sql`upper(body)`).stored()",
      ),
      problems: [{ says: says.stored }],
    },
    {
      title: "two added columns chained, each checked",
      file,
      source: migration(
        up(
          `await db.schema.alterTable("note").addColumn("a", "text", (column) => column.unique()).addColumn("b", "text", (column) => column.notNull()).execute();`,
        ),
      ),
      problems: [{ says: says.unique }, { says: says.notNull }],
    },
  ],
});
