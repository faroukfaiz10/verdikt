import {
  acknowledgementHint,
  addedColumnCallback,
  calledMethod,
  columnCalls,
  hasReason,
  locateMigration,
  noAcknowledgement,
  readAcknowledgement,
  reportStaleReason,
} from "./db-file.js";

const destructiveMethods = new Map([
  ["dropTable", "drops a table and every row in it"],
  ["dropColumn", "drops a column and the values it held"],
  ["renameColumn", "renames a column that released code still reads"],
  ["renameTo", "renames a table that released code still reads"],
  ["dropIndex", "drops an index queries or uniqueness may rely on"],
  ["dropType", "drops a type columns may still use"],
  ["dropSchema", "drops a schema and everything in it"],
]);

export const destructiveChangeIsAcknowledged = {
  id: "destructive-change-is-acknowledged",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `acknowledged.destructive` in a migration that drops or renames a table, column, index, type or schema, or adds a NOT NULL column without a default to an existing table.",
    },
    schema: [],
  },
  create(context) {
    if (locateMigration(context.filename) === null) return {};
    let acknowledgement = noAcknowledgement();
    let destructive = false;
    const flag = (node, what) => {
      destructive = true;
      if (hasReason(acknowledgement, "destructive")) return;
      context.report({
        node,
        message: `This migration ${what}, which loses data or breaks the code already released against the old schema, and a migration cannot be undone. If that is intended, ${acknowledgementHint("destructive")}.`,
      });
    };
    return {
      Program(program) {
        acknowledgement = readAcknowledgement(program);
      },
      CallExpression(node) {
        const method = calledMethod(node);
        const what = destructiveMethods.get(method);
        if (what !== undefined) {
          flag(node, what);
          return;
        }
        const added = addedColumnCallback(node);
        if (added === null) return;
        const methods = (columnCalls(added.callback) ?? []).map(
          (call) => call.method,
        );
        if (methods.includes("notNull") && !methods.includes("defaultTo"))
          flag(
            node,
            "adds a NOT NULL column without a default to an existing table, which fails as soon as the table holds a row",
          );
      },
      "Program:exit"() {
        reportStaleReason(context, acknowledgement, "destructive", destructive);
      },
    };
  },
};
