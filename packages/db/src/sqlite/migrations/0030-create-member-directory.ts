import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "kysely's schema builder has no STRICT option, and `strict` is fixed SQL that every SQLite since 3.37 reads the same way.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("member_directory")
    .addColumn("org_id", "text", (column) => column.notNull())
    .addColumn("member_id", "text", (column) => column.notNull())
    .addColumn("name", "text", (column) => column.notNull())
    .addColumn("listed", "integer", (column) =>
      column.notNull().check(sql`listed in (0, 1)`),
    )
    .addColumn("refreshed_at", "text", (column) => column.notNull())
    .addPrimaryKeyConstraint("member_directory_pkey", ["org_id", "member_id"])
    .modifyEnd(sql`strict`)
    .execute();
}
