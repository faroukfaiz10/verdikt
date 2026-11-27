import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "the table is new and empty, and the builder has no check expression nor partial index predicate, so the SQL only states which kinds exist and that one first admin link lives at a time",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("link")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("kind", "text", (column) => column.notNull())
    .addColumn("token_hash", "text", (column) => column.notNull())
    .addColumn("role", "text", (column) => column.notNull())
    .addColumn("email", "text")
    .addColumn("member_id", "text", (column) =>
      column.references("auth_user.id").onDelete("cascade"),
    )
    .addColumn("created_by", "text", (column) =>
      column.references("auth_user.id").onDelete("set null"),
    )
    .addColumn("created_at", "timestamptz", (column) => column.notNull())
    .addColumn("expires_at", "timestamptz", (column) => column.notNull())
    .addColumn("consumed_at", "timestamptz")
    .addColumn("revoked_at", "timestamptz")
    .addCheckConstraint(
      "link_kind_check",
      sql`kind in ('invite', 'reset', 'first-admin')`,
    )
    .execute();
  await db.schema
    .createIndex("link_token_hash_uidx")
    .unique()
    .on("link")
    .column("token_hash")
    .execute();
  await db.schema
    .createIndex("link_one_live_first_admin_uidx")
    .unique()
    .on("link")
    .column("kind")
    .where(
      sql<boolean>`kind = 'first-admin' and consumed_at is null and revoked_at is null`,
    )
    .execute();
}
