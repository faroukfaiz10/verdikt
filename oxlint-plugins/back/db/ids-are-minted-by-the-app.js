import { readStringLiteral } from "../../kit/ast.js";
import { calledMethod } from "./db-file.js";
import { enclosingCall, tableOf, watchSyncedTables } from "./synced-tables.js";

const why =
  "Verdikt ids are text the app mints as UUIDv7, so a row can be created offline on one machine and synced to the others without colliding";
const generatedIds = new Set([
  "autoIncrement",
  "generatedAlwaysAsIdentity",
  "generatedByDefaultAsIdentity",
]);
const serialTypes = /^(small|big)?serial$/i;
const typedMethods = new Map([
  ["addColumn", 1],
  ["setDataType", 0],
]);

export const idsAreMintedByTheApp = {
  id: "ids-are-minted-by-the-app",
  meta: {
    type: "problem",
    docs: {
      description:
        "Reject, in a migration, autoIncrement(), generated identity columns and serial types, and on a synced table addPrimaryKeyConstraint() and any primaryKey() beside the one SyncedTableColumns adds to id.",
    },
    schema: [],
  },
  create(context) {
    return watchSyncedTables(context, ({ calls, synced }) => {
      for (const call of calls) {
        const what = describe(call, synced);
        if (what !== null)
          context.report({ node: call, message: `${what}. ${why}.` });
      }
    });
  },
};

function describe(call, synced) {
  const method = calledMethod(call);
  if (generatedIds.has(method))
    return `\`${method}()\` lets the database number rows, and two machines numbering offline hand out the same id`;
  const typeAt = typedMethods.get(method);
  if (typeAt !== undefined) {
    const type = readStringLiteral(call.arguments[typeAt]);
    if (type !== null && serialTypes.test(type))
      return `\`${type}\` lets the database number rows, and two machines numbering offline hand out the same id`;
  }
  if (method === "addPrimaryKeyConstraint" && synced.has(tableOf(call)))
    return `\`addPrimaryKeyConstraint()\` gives the synced table \`${tableOf(call)}\` another key, while sync matches a row on its \`id\` alone, the key \`SyncedTableColumns\` adds`;
  if (method === "primaryKey") {
    const column = enclosingCall(call, ["addColumn"]);
    const table = column === null ? null : tableOf(column);
    if (synced.has(table))
      return `\`primaryKey()\` gives the synced table \`${table}\` a second key, while sync matches a row on its \`id\` alone, the key \`SyncedTableColumns\` adds`;
  }
  return null;
}
