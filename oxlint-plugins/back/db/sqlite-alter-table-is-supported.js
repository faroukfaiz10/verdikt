import { calledMethod, isOnAlterTable, locateMigration } from "./db-file.js";

const rebuild =
  "SQLite's ALTER TABLE only renames a table, adds, renames or drops a column, so the change is a rebuild: create the new table, copy the rows across with `insertInto(...).expression(...)` in a data migration, drop the old table and rename the new one";

const unsupported = new Map([
  [
    "alterColumn",
    `cannot change a column's type, default or nullability. ${rebuild}`,
  ],
  ["modifyColumn", `cannot change a column's definition. ${rebuild}`],
  [
    "addPrimaryKeyConstraint",
    `cannot add a primary key to an existing table. ${rebuild}`,
  ],
  [
    "addUniqueConstraint",
    `cannot add a unique constraint to an existing table. Create a unique index with \`db.schema.createIndex(...).unique()\`, or ${rebuild.charAt(0).toLowerCase()}${rebuild.slice(1)}`,
  ],
  [
    "addForeignKeyConstraint",
    `cannot add a foreign key to an existing table. ${rebuild}`,
  ],
  [
    "addCheckConstraint",
    `cannot add a check constraint to an existing table. ${rebuild}`,
  ],
  ["dropConstraint", `cannot drop a constraint. ${rebuild}`],
  ["renameConstraint", `cannot rename a constraint. ${rebuild}`],
  [
    "setSchema",
    "has no schemas to move a table between; a SQLite database is one file",
  ],
  [
    "addIndex",
    "has no index clause in ALTER TABLE. Use `db.schema.createIndex(...)`",
  ],
  [
    "dropIndex",
    "has no index clause in ALTER TABLE. Use `db.schema.dropIndex(...)`",
  ],
]);

export const sqliteAlterTableIsSupported = {
  id: "sqlite-alter-table-is-supported",
  meta: {
    type: "problem",
    docs: {
      description:
        "Reject the alterTable methods SQLite does not support in a SQLite migration: altering or modifying a column, adding, dropping or renaming a constraint, moving schema, and index clauses.",
    },
    schema: [],
  },
  create(context) {
    if (locateMigration(context.filename)?.dialect !== "sqlite") return {};
    return {
      CallExpression(node) {
        const method = calledMethod(node);
        const why = unsupported.get(method);
        if (why === undefined || !isOnAlterTable(node)) return;
        context.report({
          node,
          message: `\`alterTable(...).${method}()\` fails on SQLite, which ${why}.`,
        });
      },
    };
  },
};
