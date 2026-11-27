import { locateMigration } from "./db-file.js";

const foreignKeysPragma = /\bpragma\s+(?:[\w"`[\]]+\.)?["`[]?foreign_keys\b/i;

export const sqliteNoForeignKeysPragma = {
  id: "sqlite-no-foreign-keys-pragma",
  meta: {
    type: "problem",
    docs: {
      description:
        "Reject PRAGMA foreign_keys, in any case, in the SQL of a SQLite migration.",
    },
    schema: [],
  },
  create(context) {
    if (locateMigration(context.filename)?.dialect !== "sqlite") return {};
    const check = (node, text) => {
      if (typeof text !== "string" || !foreignKeysPragma.test(text)) return;
      context.report({
        node,
        message:
          "A migration never sets `PRAGMA foreign_keys`: foreign key enforcement is a setting of the connection, owned by the code that opens the database and runs the migrator, so toggling it in one migration leaks into every later migration and query on that connection, and does nothing at all inside a transaction. Leave it to the runner.",
      });
    };
    return {
      Literal(node) {
        check(node, node.value);
      },
      TemplateLiteral(node) {
        check(node, node.quasis.map((quasi) => quasi.value.cooked).join(" "));
      },
    };
  },
};
