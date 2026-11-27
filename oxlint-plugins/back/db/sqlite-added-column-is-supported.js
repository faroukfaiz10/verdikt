import {
  addedColumnCallback,
  columnCalls,
  locateMigration,
} from "./db-file.js";

const why =
  "SQLite's ALTER TABLE ADD COLUMN accepts only a nullable column or one with a constant default, never a key, a unique column or a stored generated column; for anything else, create the new table, copy the rows across, drop the old one and rename the new one";

export const sqliteAddedColumnIsSupported = {
  id: "sqlite-added-column-is-supported",
  meta: {
    type: "problem",
    docs: {
      description:
        "Reject, in alterTable(...).addColumn() of a SQLite migration, a NOT NULL column without a constant non-null default, unique(), primaryKey(), autoIncrement(), an expression default, references() with a non-null default and a stored generated column.",
    },
    schema: [],
  },
  create(context) {
    if (locateMigration(context.filename)?.dialect !== "sqlite") return {};
    return {
      CallExpression(node) {
        const added = addedColumnCallback(node);
        if (added === null) return;
        const calls = columnCalls(added.callback) ?? [];
        for (const problem of describeColumn(calls))
          context.report({
            node: problem.node ?? node,
            message: `${problem.what}: ${why}.`,
          });
      },
    };
  },
};

function describeColumn(calls) {
  const problems = [];
  const byMethod = (method) => calls.filter((call) => call.method === method);
  const defaults = byMethod("defaultTo");
  const lastDefault = defaults.at(-1)?.call.arguments[0];
  const constant =
    lastDefault === undefined ? undefined : readConstant(lastDefault);
  for (const { call } of defaults) {
    const argument = call.arguments[0];
    if (argument !== undefined && readConstant(argument) === undefined)
      problems.push({
        node: call,
        what: '`defaultTo()` here is an expression, and an added column\'s default must be a literal value such as `0` or `"draft"`',
      });
  }
  for (const { call } of byMethod("notNull")) {
    if (constant === undefined || constant === null)
      problems.push({
        node: call,
        what: "`notNull()` needs a constant non-null `defaultTo()` on an added column, because SQLite fills existing rows with the default",
      });
  }
  for (const method of ["unique", "primaryKey", "autoIncrement"]) {
    for (const { call } of byMethod(method))
      problems.push({
        node: call,
        what: `\`${method}()\` cannot be added to an existing table`,
      });
  }
  if (
    byMethod("references").length > 0 &&
    constant !== undefined &&
    constant !== null
  ) {
    problems.push({
      node: byMethod("references")[0].call,
      what: "`references()` on an added column needs a NULL default, because with foreign keys on SQLite refuses a referencing column whose default is not NULL",
    });
  }
  if (byMethod("generatedAlwaysAs").length > 0) {
    for (const { call } of byMethod("stored"))
      problems.push({
        node: call,
        what: "a stored generated column cannot be added to an existing table; a virtual one can",
      });
  }
  return problems;
}

function readConstant(node) {
  if (node.type === "Literal") return node.value;
  if (node.type === "TemplateLiteral" && node.expressions.length === 0)
    return node.quasis[0].value.cooked;
  if (
    node.type === "UnaryExpression" &&
    (node.operator === "-" || node.operator === "+") &&
    node.argument.type === "Literal" &&
    typeof node.argument.value === "number"
  )
    return node.argument.value;
  return undefined;
}
