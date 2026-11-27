import { SyncedTableColumns } from "@repo/db/synced-table/synced-table";
import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  const synced = new SyncedTableColumns("postgres");
  await synced
    .addTo(db.schema.createTable("comment_thread"))
    .addColumn("task_id", "text", (column) =>
      column.notNull().references("task.id"),
    )
    .addColumn("path", "text", (column) => column.notNull())
    .addColumn("anchor_json", "text", (column) => column.notNull())
    .addColumn("resolved_at", "timestamptz")
    .addColumn("resolved_by", "text")
    .addColumn("sync_seq", "bigint", (column) => column.notNull().defaultTo(0))
    .execute();
  await synced.createSyncIndex(db.schema, "comment_thread").execute();
  await db.schema
    .createIndex("comment_thread_task_path_index")
    .on("comment_thread")
    .columns(["task_id", "path"])
    .execute();
  await db.schema
    .createIndex("comment_thread_sync_seq_index")
    .on("comment_thread")
    .columns(["org_id", "sync_seq"])
    .execute();
  await synced
    .addTo(db.schema.createTable("comment"))
    .addColumn("thread_id", "text", (column) =>
      column.notNull().references("comment_thread.id"),
    )
    .addColumn("body", "text", (column) => column.notNull())
    .addColumn("edited_at", "timestamptz")
    .addColumn("sync_seq", "bigint", (column) => column.notNull().defaultTo(0))
    .execute();
  await synced.createSyncIndex(db.schema, "comment").execute();
  await db.schema
    .createIndex("comment_thread_index")
    .on("comment")
    .column("thread_id")
    .execute();
  await db.schema
    .createIndex("comment_sync_seq_index")
    .on("comment")
    .columns(["org_id", "sync_seq"])
    .execute();
}
