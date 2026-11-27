import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "the CHECK lists the two states of a task as literals, which every Postgres reads the same way.",
  locking:
    "the Postgres task table was never released: no server runs these migrations before step 9 of the MVP, so the check scans no row.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("task")
    .addCheckConstraint("task_state_check", sql`state in ('on', 'off')`)
    .execute();
}
