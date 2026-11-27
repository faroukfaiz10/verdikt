import { readStringLiteral } from "../../kit/ast.js";
import { calledMethod } from "./db-file.js";
import { syncedTableOf, watchSyncedTables } from "./synced-tables.js";

export const syncedTableHasSyncIndex = {
  id: "synced-table-has-sync-index",
  meta: {
    type: "problem",
    docs: {
      description:
        'Require a migration that passes db.schema.createTable("x") to SyncedTableColumns#addTo to also run createSyncIndex(db.schema, "x"), the (org_id, updated_at) index sync reads by.',
    },
    schema: [],
  },
  create(context) {
    return watchSyncedTables(context, ({ calls }) => {
      const indexed = new Set(
        calls
          .filter((call) => calledMethod(call) === "createSyncIndex")
          .map((call) => readStringLiteral(call.arguments[1])),
      );
      for (const call of calls) {
        const table = syncedTableOf(call);
        if (table === undefined) continue;
        if (table === null) {
          context.report({
            node: call,
            message:
              '`addTo()` receives something other than `db.schema.createTable("name")`, so the lint cannot tell which table is synced and the rules on synced tables stop at it. Pass the `createTable` call inline, with the table name as a string.',
          });
          continue;
        }
        if (indexed.has(table)) continue;
        context.report({
          node: call,
          message: `The synced table \`${table}\` has no sync index: sync pulls an organisation's rows changed since its last pull, which scans the whole table without an index on \`(org_id, updated_at)\`. Add \`await new SyncedTableColumns(<dialect>).createSyncIndex(db.schema, "${table}").execute();\` to this migration.`,
        });
      }
    });
  },
};
