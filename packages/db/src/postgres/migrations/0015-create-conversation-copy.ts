import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("conversation_copy")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("org_id", "text", (column) => column.notNull())
    .addColumn("owner", "text", (column) => column.notNull())
    .addColumn("task_id", "text", (column) => column.notNull())
    .addColumn("session_id", "text", (column) => column.notNull())
    .addColumn("conversation_id", "text", (column) => column.notNull())
    .addColumn("chunks", "integer", (column) => column.notNull())
    .addColumn("raw_bytes", "integer", (column) => column.notNull())
    .addColumn("stored_bytes", "integer", (column) => column.notNull())
    .addColumn("created_at", "timestamptz", (column) => column.notNull())
    .addColumn("updated_at", "timestamptz", (column) => column.notNull())
    .execute();
  await db.schema
    .createIndex("conversation_copy_owner_conversation_index")
    .on("conversation_copy")
    .columns(["owner", "conversation_id"])
    .execute();
  await db.schema
    .createIndex("conversation_copy_org_index")
    .on("conversation_copy")
    .column("org_id")
    .execute();
  await db.schema
    .createTable("conversation_chunk")
    .addColumn("copy_id", "text", (column) =>
      column.notNull().references("conversation_copy.id").onDelete("cascade"),
    )
    .addColumn("seq", "integer", (column) => column.notNull())
    .addColumn("start", "integer", (column) => column.notNull())
    .addColumn("raw_size", "integer", (column) => column.notNull())
    .addColumn("stored_size", "integer", (column) => column.notNull())
    .addColumn("hash", "text", (column) => column.notNull())
    .addColumn("created_at", "timestamptz", (column) => column.notNull())
    .addPrimaryKeyConstraint("conversation_chunk_pkey", ["copy_id", "seq"])
    .execute();
}
