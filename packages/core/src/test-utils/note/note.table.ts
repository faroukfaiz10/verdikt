import type { Migrations } from "@repo/db/migrator/database-migrator";
import {
  SYNCED_TABLE_COLUMNS,
  type SyncedTable,
  SyncedTableColumns,
} from "@repo/db/synced-table/synced-table";
import type {
  DatabaseColumns,
  DatabaseKind,
} from "@repo/db/table-columns/table-columns";
import { type ColumnType, type Kysely, sql } from "kysely";

export const NOTE_BODY_LIMIT = 280;

export interface NoteLabels {
  colour: string;
  tags: string[];
}

export interface NoteTable extends SyncedTable {
  body: string;
  pinned: ColumnType<boolean, boolean | undefined, boolean>;
  labels: NoteLabels;
}

export interface NoteDatabase {
  note: NoteTable;
}

export const NOTE_COLUMNS = {
  note: {
    ...SYNCED_TABLE_COLUMNS,
    body: { kind: "text", nullable: false, optional: false },
    pinned: { kind: "boolean", nullable: false, optional: true },
    labels: { kind: "json", nullable: false, optional: false },
  },
} as const satisfies DatabaseColumns<NoteDatabase>;

export const NOTE_DB = Symbol("NOTE_DB");

export type NoteDb = Kysely<NoteDatabase>;

export function noteMigration(kind: DatabaseKind): Migrations[string] {
  return {
    up: async (db: Kysely<unknown>) => {
      const synced = new SyncedTableColumns(kind);
      await synced
        .addTo(db.schema.createTable("note"))
        .addColumn("body", "text", (column) =>
          column
            .notNull()
            .check(sql`length(body) <= ${sql.lit(NOTE_BODY_LIMIT)}`),
        )
        .addColumn(
          "pinned",
          kind === "postgres" ? "boolean" : "integer",
          (column) =>
            column
              .notNull()
              .defaultTo(kind === "postgres" ? sql`false` : sql`0`),
        )
        .addColumn("labels", kind === "postgres" ? "jsonb" : "text", (column) =>
          column.notNull(),
        )
        .execute();
      await synced.createSyncIndex(db.schema, "note").execute();
    },
  };
}

export function noteMigrations(kind: DatabaseKind): Migrations {
  return { "0001-create-note": noteMigration(kind) };
}
