import {
  SYNC_MUTATION_NAMES,
  type TaskSaveArgs,
  taskSaveArgsSchema,
} from "@repo/server-contract/sync.contract";

const ARCHIVED = "archived";

export interface TaskSaveMutation {
  name: typeof SYNC_MUTATION_NAMES.TASK_SAVE;
  args: TaskSaveArgs;
  target: { table: "task"; id: string };
  parent: null;
}

export class TaskSaveReader {
  public read(args: unknown): TaskSaveMutation | null {
    const parsed = taskSaveArgsSchema.safeParse(args);
    if (!parsed.success) {
      return null;
    }
    const archived = parsed.data.state === ARCHIVED;
    if (archived !== (parsed.data.archivedAt !== null)) {
      return null;
    }
    return {
      name: SYNC_MUTATION_NAMES.TASK_SAVE,
      args: parsed.data,
      target: { table: "task", id: parsed.data.id },
      parent: null,
    };
  }
}
