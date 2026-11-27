import type { INestApplicationContext } from "@nestjs/common";
import {
  TASK_DB,
  type TaskDb,
} from "@repo/core/modules/task/database/task.tables";

const SEED_CHUNK = 50;

export interface SeededTask {
  id: string;
  orgId: string;
  owner: string;
  title: string;
  at: Date;
}

export async function seedArchivedTasks(
  module: INestApplicationContext,
  tasks: readonly SeededTask[],
): Promise<void> {
  const db = module.get<symbol, TaskDb>(TASK_DB);
  const rows = tasks.map(({ id, orgId, owner, title, at }, index) => ({
    id,
    org_id: orgId,
    owner,
    created_at: at,
    updated_at: at,
    title,
    repo_name: "platform",
    position: index,
    state: "archived",
    archived_at: at,
  }));
  for (let first = 0; first < rows.length; first += SEED_CHUNK) {
    await db
      .insertInto("task")
      .values(rows.slice(first, first + SEED_CHUNK))
      .execute();
  }
}

export async function retitleTask(
  module: INestApplicationContext,
  { id, title }: { id: string; title: string },
): Promise<void> {
  const db = module.get<symbol, TaskDb>(TASK_DB);
  await db.updateTable("task").set({ title }).where("id", "=", id).execute();
}
