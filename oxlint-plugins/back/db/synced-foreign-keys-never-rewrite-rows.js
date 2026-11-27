import { readStringLiteral } from "../../kit/ast.js";
import { calledMethod, columnCalls, receiverCalls } from "./db-file.js";
import { enclosingCall, tableOf, watchSyncedTables } from "./synced-tables.js";

const actions = new Set(["onDelete", "onUpdate"]);
const rewritingActions = new Set(["cascade", "set null", "set default"]);

export const syncedForeignKeysNeverRewriteRows = {
  id: "synced-foreign-keys-never-rewrite-rows",
  meta: {
    type: "problem",
    docs: {
      description:
        "Reject onDelete() and onUpdate() with cascade, set null or set default on a foreign key that lives in or points at a synced table.",
    },
    schema: [],
  },
  create(context) {
    return watchSyncedTables(context, ({ calls, synced }) => {
      for (const call of calls) {
        const method = calledMethod(call);
        if (!actions.has(method)) continue;
        const action = readStringLiteral(call.arguments[0])?.toLowerCase();
        if (!rewritingActions.has(action)) continue;
        const key = foreignKeyOf(call);
        if (key === null) continue;
        const table = [key.owner, key.target].find((name) => synced.has(name));
        if (table === undefined) continue;
        context.report({
          node: call,
          message: `\`${method}("${action}")\` lets the database rewrite or remove rows of the synced table \`${table}\` behind sync's back: no \`updated_at\` moves and no tombstone is left, so the other machines never hear of it. A synced row is deleted by setting \`deleted_at\`, and its dependants are soft-deleted the same way by the app; leave the key at its default \`no action\` or use \`restrict\`.`,
        });
      }
    });
  },
};

function foreignKeyOf(call) {
  const constraint = receiverCalls(call).find(
    (receiver) => calledMethod(receiver) === "addForeignKeyConstraint",
  );
  if (constraint !== undefined) return constraintKey(constraint);
  const enclosing = enclosingCall(call, [
    "addColumn",
    "addForeignKeyConstraint",
  ]);
  if (enclosing === null) return null;
  if (calledMethod(enclosing) === "addForeignKeyConstraint")
    return constraintKey(enclosing);
  const reference = (columnCalls(enclosing.arguments[2]) ?? []).find(
    (column) => column.method === "references",
  );
  return {
    owner: tableOf(enclosing),
    target: targetTable(readStringLiteral(reference?.call.arguments[0])),
  };
}

function constraintKey(constraint) {
  return {
    owner: tableOf(constraint),
    target: readStringLiteral(constraint.arguments[2]),
  };
}

function targetTable(reference) {
  if (reference === null) return null;
  const parts = reference.split(".");
  return parts.length < 2 ? null : parts.at(-2);
}
