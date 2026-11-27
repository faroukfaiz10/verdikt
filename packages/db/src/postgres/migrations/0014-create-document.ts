import { SyncedTableColumns } from "@repo/db/synced-table/synced-table";
import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  const synced = new SyncedTableColumns("postgres");
  await synced
    .addTo(db.schema.createTable("document"))
    .addColumn("task_id", "text", (column) =>
      column.notNull().references("task.id"),
    )
    .addColumn("path", "text", (column) => column.notNull())
    .addColumn("content_hash", "text", (column) => column.notNull())
    .addColumn("size", "integer", (column) => column.notNull())
    .addColumn("sync_seq", "bigint", (column) => column.notNull().defaultTo(0))
    .execute();
  await synced.createSyncIndex(db.schema, "document").execute();
  await db.schema
    .createIndex("document_task_path_index")
    .on("document")
    .columns(["task_id", "path"])
    .execute();
  await db.schema
    .createIndex("document_sync_seq_index")
    .on("document")
    .columns(["org_id", "sync_seq"])
    .execute();
}
