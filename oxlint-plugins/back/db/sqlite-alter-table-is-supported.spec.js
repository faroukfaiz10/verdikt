import { suite } from "../../kit/cases.js";
import { inDb, migration, up } from "./db-sandbox.js";
import { sqliteAlterTableIsSupported as rule } from "./sqlite-alter-table-is-supported.js";

const file = inDb("sqlite/migrations/0002-alter-note.ts");
const unsupported = [
  {
    method: "alterColumn",
    call: `alterColumn("body", (column) => column.setDataType("integer"))`,
    says: /cannot change a column's type/,
  },
  {
    method: "modifyColumn",
    call: `modifyColumn("body", "integer")`,
    says: /cannot change a column's definition/,
  },
  {
    method: "addPrimaryKeyConstraint",
    call: `addPrimaryKeyConstraint("note_pk", ["id"])`,
    says: /cannot add a primary key/,
  },
  {
    method: "addUniqueConstraint",
    call: `addUniqueConstraint("note_title_unique", ["title"])`,
    says: /Create a unique index with `db\.schema\.createIndex/,
  },
  {
    method: "addForeignKeyConstraint",
    call: `addForeignKeyConstraint("note_owner_fk", ["owner"], "user", ["id"])`,
    says: /cannot add a foreign key/,
  },
  {
    method: "addCheckConstraint",
    call: 'addCheckConstraint("note_body_check", sql`length(body) > 0`)',
    says: /cannot add a check constraint/,
  },
  {
    method: "dropConstraint",
    call: `dropConstraint("note_owner_fk")`,
    says: /cannot drop a constraint/,
  },
  {
    method: "renameConstraint",
    call: `renameConstraint("a", "b")`,
    says: /cannot rename a constraint/,
  },
  {
    method: "setSchema",
    call: `setSchema("archive")`,
    says: /a SQLite database is one file/,
  },
  {
    method: "addIndex",
    call: `addIndex("note_title_index").column("title")`,
    says: /Use `db\.schema\.createIndex/,
  },
  {
    method: "dropIndex",
    call: `dropIndex("note_title_index")`,
    says: /Use `db\.schema\.dropIndex/,
  },
];
const rebuild = /create the new table, copy the rows across/;

suite(rule, {
  accepts: [
    ...[
      `addColumn("title", "text")`,
      `dropColumn("title")`,
      `renameColumn("body", "text")`,
      `renameTo("memo")`,
    ].map((call) => ({
      title: `the supported alterTable().${call}`,
      file,
      source: migration(
        up(`await db.schema.alterTable("note").${call}.execute();`),
      ),
    })),
    {
      title: "constraints declared in a new table",
      file,
      source: migration(
        up(
          `await db.schema.createTable("note").addColumn("id", "text").addPrimaryKeyConstraint("note_pk", ["id"]).addUniqueConstraint("u", ["id"]).execute();`,
        ),
      ),
    },
    {
      title: "the same change on Postgres",
      file: inDb("postgres/migrations/0002-alter-note.ts"),
      source: migration(
        up(
          `await db.schema.alterTable("note").alterColumn("body", (column) => column.setNotNull()).execute();`,
        ),
      ),
    },
  ],
  rejects: [
    ...unsupported.map(({ method, call, says }) => ({
      title: `alterTable().${method}`,
      file,
      source: migration(
        up(`await db.schema.alterTable("note").${call}.execute();`),
      ),
      problems: [
        {
          says: new RegExp(
            `\`alterTable\\(\\.\\.\\.\\)\\.${method}\\(\\)\` fails on SQLite, which .*${says.source}`,
          ),
          line: 4,
          column: 9,
        },
      ],
    })),
    {
      title:
        "a rebuild advice for an altered column, chained after an added one",
      file,
      source: migration(
        up(
          `await db.schema.alterTable("note").addColumn("title", "text").alterColumn("body", (column) => column.dropDefault()).execute();`,
        ),
      ),
      problems: [{ says: rebuild }],
    },
  ],
});
