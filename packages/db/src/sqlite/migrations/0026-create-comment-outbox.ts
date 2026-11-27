import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "kysely's schema builder has no STRICT option, and `strict` is a fixed SQLite keyword that every SQLite since 3.37 reads the same way.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("comment_outbox")
    .addColumn("org_id", "text", (column) => column.notNull())
    .addColumn("kind", "text", (column) =>
      column.notNull().check(sql`kind in ('thread', 'comment')`),
    )
    .addColumn("row_id", "text", (column) => column.notNull())
    .addColumn("revision", "integer", (column) => column.notNull())
    .addPrimaryKeyConstraint("comment_outbox_pkey", [
      "org_id",
      "kind",
      "row_id",
    ])
    .modifyEnd(sql`strict`)
    .execute();
  await db.schema
    .createTable("comment_outbox_target")
    .addColumn("org_id", "text", (column) => column.primaryKey().notNull())
    .modifyEnd(sql`strict`)
    .execute();
}
