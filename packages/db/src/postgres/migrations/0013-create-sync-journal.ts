import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("sync_counter")
    .addColumn("org_id", "text", (column) => column.primaryKey().notNull())
    .addColumn("sync_seq", "bigint", (column) => column.notNull())
    .execute();
  await db.schema
    .createTable("sync_client")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("member_id", "text", (column) =>
      column.notNull().references("auth_user.id").onDelete("cascade"),
    )
    .addColumn("last_mutation_id", "bigint", (column) => column.notNull())
    .addColumn("created_at", "timestamptz", (column) => column.notNull())
    .addColumn("updated_at", "timestamptz", (column) => column.notNull())
    .execute();
  await db.schema
    .createIndex("sync_client_member_index")
    .on("sync_client")
    .column("member_id")
    .execute();
  await db.schema
    .createTable("sync_refused_mutation")
    .addColumn("client_id", "text", (column) =>
      column.notNull().references("sync_client.id").onDelete("cascade"),
    )
    .addColumn("mutation_id", "bigint", (column) => column.notNull())
    .addColumn("code", "text", (column) => column.notNull())
    .addColumn("refused_at", "timestamptz", (column) => column.notNull())
    .addPrimaryKeyConstraint("sync_refused_mutation_pkey", [
      "client_id",
      "mutation_id",
    ])
    .execute();
}
