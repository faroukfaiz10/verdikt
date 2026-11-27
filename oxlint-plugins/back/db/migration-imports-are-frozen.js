import { moduleSourceVisitors } from "../../kit/module-sources.js";
import { locateMigration } from "./db-file.js";

const allowed = /^kysely(\/.+)?$/;
const syncedTable = "@repo/db/synced-table/synced-table";
const otherMigration = /^(@repo\/db\/(sqlite|postgres)\/migrations\/|\.\.?\/)/;
const tableTypes = /\.database(\.js|\.ts)?$/;

export const migrationImportsAreFrozen = {
  id: "migration-imports-are-frozen",
  meta: {
    type: "problem",
    docs: {
      description:
        "Restrict a migration's imports to kysely, kysely/* and @repo/db/synced-table/synced-table, so it keeps doing what it did when it was released.",
    },
    schema: [],
  },
  create(context) {
    if (locateMigration(context.filename) === null) return {};
    const check = (node, source) => {
      if (typeof source !== "string") return;
      if (allowed.test(source) || source === syncedTable) return;
      context.report({ node, message: describe(source) });
    };
    return {
      ...moduleSourceVisitors(check),
      ImportExpression(node) {
        if (node.source.type === "Literal") check(node, node.source.value);
        else
          context.report({
            node,
            message:
              "A migration imports nothing dynamically: what it loads must be fixed when it is released. Import `kysely` statically instead.",
          });
      },
    };
  },
};

function describe(source) {
  const frozen =
    "A migration is frozen in time: once released it must do on every database exactly what it did on the first one, so it imports only `kysely`, `kysely/*` and `@repo/db/synced-table/synced-table`.";
  if (source === "@repo/core" || source.startsWith("@repo/core/"))
    return `${frozen} \`${source}\` is domain code that keeps changing; copy the values the migration needs into it.`;
  if (tableTypes.test(source))
    return `${frozen} \`${source}\` describes today's tables, which later migrations change; type the database as \`Kysely<any>\` and write table and column names out.`;
  if (otherMigration.test(source))
    return `${frozen} \`${source}\` is another file of the package, and a migration shares nothing with it; copy what it needs.`;
  return `${frozen} \`${source}\` is not one of them.`;
}
