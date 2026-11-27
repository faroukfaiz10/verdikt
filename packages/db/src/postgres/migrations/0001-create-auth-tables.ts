import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "the tables are new and empty, and the builder has no now() default nor a partial index predicate, so the SQL only writes defaults and the one-owner index",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("auth_user")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("name", "text", (column) => column.notNull())
    .addColumn("email", "text", (column) => column.notNull())
    .addColumn("email_verified", "boolean", (column) => column.notNull())
    .addColumn("image", "text")
    .addColumn("created_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("updated_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("role", "text")
    .addColumn("banned", "boolean")
    .addColumn("ban_reason", "text")
    .addColumn("ban_expires", "timestamptz")
    .addColumn("credential_version", "integer", (column) =>
      column.notNull().defaultTo(0),
    )
    .execute();
  await db.schema
    .createIndex("auth_user_email_uidx")
    .unique()
    .on("auth_user")
    .column("email")
    .execute();
  await db.schema
    .createIndex("auth_user_one_owner_uidx")
    .unique()
    .on("auth_user")
    .column("role")
    .where(sql.ref("role"), "=", "owner")
    .execute();

  await db.schema
    .createTable("auth_session")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("expires_at", "timestamptz", (column) => column.notNull())
    .addColumn("token", "text", (column) => column.notNull())
    .addColumn("created_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("updated_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("ip_address", "text")
    .addColumn("user_agent", "text")
    .addColumn("user_id", "text", (column) =>
      column.notNull().references("auth_user.id").onDelete("cascade"),
    )
    .addColumn("impersonated_by", "text")
    .addColumn("device_name", "text")
    .addColumn("app_version", "text")
    .addColumn("credential_version", "integer", (column) =>
      column.notNull().defaultTo(0),
    )
    .execute();
  await db.schema
    .createIndex("auth_session_token_uidx")
    .unique()
    .on("auth_session")
    .column("token")
    .execute();
  await db.schema
    .createIndex("auth_session_user_id_idx")
    .on("auth_session")
    .column("user_id")
    .execute();

  await db.schema
    .createTable("auth_account")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("account_id", "text", (column) => column.notNull())
    .addColumn("provider_id", "text", (column) => column.notNull())
    .addColumn("user_id", "text", (column) =>
      column.notNull().references("auth_user.id").onDelete("cascade"),
    )
    .addColumn("access_token", "text")
    .addColumn("refresh_token", "text")
    .addColumn("id_token", "text")
    .addColumn("access_token_expires_at", "timestamptz")
    .addColumn("refresh_token_expires_at", "timestamptz")
    .addColumn("scope", "text")
    .addColumn("password", "text")
    .addColumn("created_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("updated_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .execute();
  await db.schema
    .createIndex("auth_account_user_id_idx")
    .on("auth_account")
    .column("user_id")
    .execute();

  await db.schema
    .createTable("auth_verification")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("identifier", "text", (column) => column.notNull())
    .addColumn("value", "text", (column) => column.notNull())
    .addColumn("expires_at", "timestamptz", (column) => column.notNull())
    .addColumn("created_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .addColumn("updated_at", "timestamptz", (column) =>
      column.notNull().defaultTo(sql`now()`),
    )
    .execute();
  await db.schema
    .createIndex("auth_verification_identifier_idx")
    .on("auth_verification")
    .column("identifier")
    .execute();
}
