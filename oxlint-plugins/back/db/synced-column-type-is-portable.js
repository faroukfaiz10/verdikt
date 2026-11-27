import { readStringLiteral } from "../../kit/ast.js";
import { calledMethod } from "./db-file.js";
import { enclosingCall, tableOf, watchSyncedTables } from "./synced-tables.js";

const portable = {
  sqlite: new Set(["text", "integer", "real"]),
  postgres: new Set([
    "text",
    "integer",
    "bigint",
    "boolean",
    "double precision",
    "timestamptz",
    "jsonb",
  ]),
};
const serialTypes = /^(small|big)?serial$/i;
const advice = [
  {
    pattern: /^timestamp(\(\d+\))?( without time zone)?$/i,
    text: "drops the time zone, so the same instant reads differently on machines in other zones; use `timestamptz` on Postgres and ISO-8601 `text` on SQLite, as `SyncedTableColumns` does",
  },
  {
    pattern: /\[\]$/,
    text: "is an array, which SQLite has no counterpart for; store JSON (`jsonb` on Postgres, `text` on SQLite) or a child table",
  },
  {
    pattern: /^(var)?char(acter)?( varying)?(\(\d+\))?$/i,
    text: "is a bounded string that SQLite does not enforce, so a value one side accepts the other refuses; use `text` with a `check()` on its length",
  },
  {
    pattern: /^jsonb?$/i,
    text: "has no SQLite type: SQLite gives it numeric affinity and turns a JSON number into an integer; use `text` on SQLite and `jsonb` on Postgres",
    only: "sqlite",
  },
  {
    pattern: /^timestamptz$/i,
    text: "has no SQLite type; store the instant as ISO-8601 `text`, as `SyncedTableColumns` does",
    only: "sqlite",
  },
  {
    pattern: /^json$/i,
    text: "keeps duplicate keys and key order, which `jsonb` and SQLite's `text` round-trip differently; use `jsonb`",
    only: "postgres",
  },
  {
    pattern: /^(bigint|boolean|double precision)$/i,
    text: "is refused by a `STRICT` table (ADR-0040); write `integer` for a whole number or a boolean and `real` for a float on SQLite, and keep `bigint`, `boolean` or `double precision` on Postgres",
    only: "sqlite",
  },
  {
    pattern: /^(real|float4|numeric|decimal)(\(\d+(, ?\d+)?\))?$/i,
    text: "stores numbers with a different precision on each side; use `double precision` on Postgres and `real` on SQLite for floats, or `integer`/`bigint` in the smallest unit for exact values",
  },
  {
    pattern: /^uuid$/i,
    text: "exists only on Postgres; ids are `text` on both sides, as `SyncedTableColumns` makes `id`",
  },
];

export const syncedColumnTypeIsPortable = {
  id: "synced-column-type-is-portable",
  meta: {
    type: "problem",
    docs: {
      description:
        "Restrict a column added to a synced table to text, integer and real on SQLite, whose tables are STRICT, and to text, integer, bigint, boolean, double precision, timestamptz and jsonb on Postgres.",
    },
    schema: [],
  },
  create(context) {
    return watchSyncedTables(context, ({ calls, synced, migration }) => {
      const allowed = portable[migration.dialect];
      for (const call of calls) {
        const typed = typedColumn(call);
        if (typed === null || !synced.has(typed.table)) continue;
        const type = readStringLiteral(typed.type);
        if (type !== null && (allowed.has(type) || serialTypes.test(type)))
          continue;
        context.report({
          node: typed.type ?? call,
          message: describe(type, typed.table, migration.dialect, allowed),
        });
      }
    });
  },
};

function typedColumn(call) {
  const method = calledMethod(call);
  if (method === "addColumn")
    return { table: tableOf(call), type: call.arguments[1] };
  if (method !== "setDataType") return null;
  const column = enclosingCall(call, ["alterColumn"]);
  return column === null
    ? null
    : { table: tableOf(column), type: call.arguments[0] };
}

function describe(type, table, dialect, allowed) {
  const list = [...allowed].map((name) => `\`${name}\``).join(", ");
  const rule = `A column of the synced table \`${table}\` has a type that exists on both SQLite and Postgres, so a row syncs without changing meaning: on ${dialect === "sqlite" ? "SQLite" : "Postgres"} that is ${list}.`;
  if (type === null)
    return `${rule} Write the type as one of these literals, not an expression.`;
  const reason = advice.find(
    ({ pattern, only }) =>
      pattern.test(type) && (only === undefined || only === dialect),
  );
  return `${rule} \`${type}\` ${reason?.text ?? "is not one of them"}.`;
}
