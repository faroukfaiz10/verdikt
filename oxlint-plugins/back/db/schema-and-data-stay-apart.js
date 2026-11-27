import { readStaticKey } from "../../kit/ast.js";
import { calledMethod, locateMigration } from "./db-file.js";

const dataMethods = new Set([
  "insertInto",
  "replaceInto",
  "updateTable",
  "deleteFrom",
  "mergeInto",
]);

export const schemaAndDataStayApart = {
  id: "schema-and-data-stay-apart",
  meta: {
    type: "problem",
    docs: {
      description:
        "Reject insertInto, replaceInto, updateTable, deleteFrom and mergeInto in a migration that also changes the schema through db.schema.",
    },
    schema: [],
  },
  create(context) {
    if (locateMigration(context.filename) === null) return {};
    let changesSchema = false;
    const dataCalls = [];
    return {
      MemberExpression(node) {
        if (readStaticKey(node) === "schema") changesSchema = true;
      },
      CallExpression(node) {
        const method = calledMethod(node);
        if (dataMethods.has(method)) dataCalls.push({ node, method });
      },
      "Program:exit"() {
        if (!changesSchema) return;
        for (const { node, method } of dataCalls) {
          context.report({
            node,
            message: `\`${method}\` changes data in a migration that also changes the schema. Keep the data step in its own migration file, numbered after the schema change, so each one is small, reviewed for what it is, and a failure points at either the schema or the data.`,
          });
        }
      },
    };
  },
};
