import { readStringLiteral } from "../../kit/ast.js";
import {
  acknowledgementHint,
  calledMethod,
  chainCall,
  columnCalls,
  hasReason,
  locateMigration,
  noAcknowledgement,
  readAcknowledgement,
  reportStaleReason,
} from "./db-file.js";

const name = String.raw`(?:"[^"]+"|[a-z_][\w$]*|\?)`;
const table = String.raw`(${name}(?:\.${name})?)`;
const createdTable = new RegExp(
  String.raw`\bcreate\s+(?:(?:global\s+|local\s+)?(?:temporary|temp|unlogged)\s+)?table\s+(?:if\s+not\s+exists\s+)?${table}`,
  "g",
);
const createdIndex = new RegExp(
  String.raw`\bcreate\s+(?:unique\s+)?index\s+(?:concurrently\s+)?(?:if\s+not\s+exists\s+)?(?:(?!on\b)${name}\s+)?on\s+(?:only\s+)?${table}`,
  "g",
);
const alteredTable = new RegExp(
  String.raw`^\s*alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${table}([\s\S]*)$`,
);
const rawChanges = [
  {
    pattern:
      /\badd\s+(?:constraint\s+\S+\s+)?(?:unique|primary\s+key)\b(?![^,]*\busing\s+index\b)/,
    kind: "index",
  },
  {
    pattern:
      /\badd\s+(?:constraint\s+\S+\s+)?(?:foreign\s+key|check)\b(?![^,]*\bnot\s+valid\b)/,
    kind: "constraint",
  },
  { pattern: /\bset\s+not\s+null\b/, kind: "notNull" },
  {
    pattern: new RegExp(
      String.raw`\balter\s+(?:column\s+)?${name}\s+(?:set\s+data\s+)?type\b`,
    ),
    kind: "dataType",
  },
];

const shared =
  "on a table that already exists, and the server keeps answering during a rolling deploy";
const reasons = {
  index: `builds an index ${shared}: a plain CREATE INDEX blocks every write to the table until the index is built, and CREATE INDEX CONCURRENTLY cannot run because the migrator runs every Postgres migration in one transaction. Create the index in the migration that creates the table, or first extend \`DatabaseMigrator\` to run a migration outside the transaction`,
  constraint: `adds a foreign key or check constraint ${shared}: Postgres checks every row while it holds a lock that blocks writes, and kysely's builder has no NOT VALID. Add the constraint with \`sql\` and \`not valid\`, which only checks new rows, then \`validate constraint\` in a later migration, which checks the old rows without blocking writes`,
  notNull: `sets NOT NULL ${shared}: Postgres scans every row under a lock that blocks reads and writes. Add a \`check (column is not null) not valid\` constraint, validate it in a later migration, then set NOT NULL, which Postgres proves from the validated constraint without a scan`,
  dataType: `changes a column's type ${shared}: Postgres rewrites the table under a lock that blocks reads and writes, and released code still reads the old type. Expand and contract instead: add a new column, backfill it in a data migration, switch the code to it, and drop the old column in a later migration`,
};

const builderChanges = new Map([
  ["addForeignKeyConstraint", "constraint"],
  ["addCheckConstraint", "constraint"],
  ["addUniqueConstraint", "index"],
  ["addPrimaryKeyConstraint", "index"],
  ["addIndex", "index"],
]);

const columnChanges = new Map([
  ["setNotNull", "notNull"],
  ["setDataType", "dataType"],
]);

function normalize(text) {
  return text.replaceAll('"', "").toLowerCase().split(".").at(-1);
}

function tableArgument(call) {
  const text = readStringLiteral(call?.arguments[0]);
  return text === null ? null : normalize(text);
}

function templateText(node) {
  return node.quasis.map((quasi) => quasi.value.cooked).join("?");
}

export const postgresLockingChangeIsAcknowledged = {
  id: "postgres-locking-change-is-acknowledged",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `acknowledged.locking` in a Postgres migration that builds an index, adds a validated foreign key or check constraint, sets NOT NULL or changes a column's type on a table it did not create, since each blocks the table while the server keeps answering.",
    },
    schema: [],
  },
  create(context) {
    const place = locateMigration(context.filename);
    if (place === null) return {};
    let acknowledgement = noAcknowledgement();
    const created = new Set();
    const changes = [];
    const change = (node, tableName, kind) => {
      changes.push({ node, table: tableName, kind });
    };
    const readSql = (node, text) => {
      const lower = text.toLowerCase();
      for (const match of lower.matchAll(createdTable))
        created.add(normalize(match[1]));
      for (const match of lower.matchAll(createdIndex))
        change(node, normalize(match[1]), "index");
      for (const statement of lower.split(";")) {
        const altered = alteredTable.exec(statement);
        if (altered === null) continue;
        for (const { pattern, kind } of rawChanges) {
          if (pattern.test(altered[2] ?? ""))
            change(node, normalize(altered[1]), kind);
        }
      }
    };
    const postgres = place.dialect === "postgres";
    return {
      Program(program) {
        acknowledgement = readAcknowledgement(program);
      },
      CallExpression(node) {
        if (!postgres) return;
        const method = calledMethod(node);
        if (method === "createTable") {
          const createdName = tableArgument(node);
          if (createdName !== null) created.add(createdName);
          return;
        }
        if (method === "on" && chainCall(node, "createIndex") !== undefined) {
          change(node, tableArgument(node), "index");
          return;
        }
        const alterTable = chainCall(node, "alterTable");
        if (alterTable === undefined) return;
        const builderKind = builderChanges.get(method);
        if (builderKind !== undefined) {
          change(node, tableArgument(alterTable), builderKind);
          return;
        }
        if (method !== "alterColumn") return;
        for (const call of columnCalls(node.arguments[1]) ?? []) {
          const columnKind = columnChanges.get(call.method);
          if (columnKind !== undefined)
            change(node, tableArgument(alterTable), columnKind);
        }
      },
      TemplateLiteral(node) {
        if (postgres) readSql(node, templateText(node));
      },
      Literal(node) {
        if (postgres && typeof node.value === "string")
          readSql(node, node.value);
      },
      "Program:exit"() {
        const locking = changes.filter(
          (found) => found.table === null || !created.has(found.table),
        );
        reportStaleReason(
          context,
          acknowledgement,
          "locking",
          locking.length > 0,
        );
        if (hasReason(acknowledgement, "locking")) return;
        for (const found of locking) {
          context.report({
            node: found.node,
            message: `This migration ${reasons[found.kind]}. If the table is known to stay small enough to lock, ${acknowledgementHint("locking")}.`,
          });
        }
      },
    };
  },
};
