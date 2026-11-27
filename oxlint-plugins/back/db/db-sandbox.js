import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after } from "node:test";

export function inDb(rest) {
  return `/work/verdikt/packages/db/src/${rest}`;
}

export function plantDb(files) {
  const root = mkdtempSync(join(tmpdir(), "verdikt-db-"));
  for (const [relative, text] of Object.entries(files)) {
    const path = join(root, "packages/db/src", relative);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  after(() => rmSync(root, { recursive: true, force: true }));
  return (relative) => join(root, "packages/db/src", relative);
}

export const createNote = [
  `import type { Kysely } from "kysely";`,
  "",
  "export async function up(db: Kysely<any>): Promise<void> {",
  "  await db.schema",
  `    .createTable("note")`,
  `    .addColumn("id", "text", (column) => column.primaryKey())`,
  `    .addColumn("body", "text", (column) => column.notNull())`,
  "    .execute();",
  "}",
  "",
].join("\n");

export function migration(...body) {
  return [`import { type Kysely, sql } from "kysely";`, "", ...body].join("\n");
}

export function up(...lines) {
  return [
    "export async function up(db: Kysely<any>): Promise<void> {",
    ...lines.map((line) => `  ${line}`),
    "}",
  ].join("\n");
}

export function syncedMigration(...body) {
  return [
    `import type { Kysely } from "kysely";`,
    `import { SyncedTableColumns } from "@repo/db/synced-table/synced-table";`,
    "",
    ...body,
  ].join("\n");
}

export function createSynced(dialect, table, ...columns) {
  return [
    `await new SyncedTableColumns("${dialect}").addTo(db.schema.createTable("${table}"))${columns.join("")}.execute();`,
    `await new SyncedTableColumns("${dialect}").createSyncIndex(db.schema, "${table}").execute();`,
  ];
}
