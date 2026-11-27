import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "kysely's schema builder has no STRICT option nor a partial index predicate, and `strict` and the one-attached index are fixed SQL that every SQLite since 3.37 reads the same way.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("sync_organisation")
    .addColumn("org_id", "text", (column) => column.notNull())
    .addColumn("owner", "text", (column) => column.notNull())
    .addColumn("client_id", "text", (column) => column.notNull().unique())
    .addColumn("attached", "integer", (column) => column.notNull())
    .addColumn("stage", "text", (column) =>
      column.notNull().check(sql`stage in ('restamping', 'uploading', 'live')`),
    )
    .addColumn("upload_phase", "text")
    .addColumn("upload_updated_at", "text")
    .addColumn("upload_id", "text")
    .addColumn("upload_json", "text")
    .addColumn("last_mutation_id", "integer", (column) => column.notNull())
    .addColumn("cursor", "integer", (column) => column.notNull())
    .addColumn("last_synced_at", "text")
    .addColumn("detached_at", "text")
    .addColumn("created_at", "text", (column) => column.notNull())
    .addColumn("updated_at", "text", (column) => column.notNull())
    .addPrimaryKeyConstraint("sync_organisation_pkey", ["org_id", "owner"])
    .modifyEnd(sql`strict`)
    .execute();
  await db.schema
    .createIndex("sync_organisation_one_attached_uidx")
    .unique()
    .on("sync_organisation")
    .column("attached")
    .where(sql.ref("attached"), "=", 1)
    .execute();
}
