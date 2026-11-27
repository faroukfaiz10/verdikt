import type { SessionView } from "@repo/core/modules/session/session.service";
import type {
  TaskArchive,
  TaskRetitling,
} from "@repo/core/modules/task/domain/task/task.aggregate";
import type { TaskState } from "@repo/core/modules/task/domain/task/task.types";
import type { ListArchivedResponseDto } from "@repo/core/modules/task/queries/list-archived/list-archived.response.dto";

export const TASK_CATALOG_PORT = Symbol("TASK_CATALOG_PORT");

export interface Task {
  id: string;
  title: string;
  pinned: boolean;
  sessions: SessionView[];
  state: TaskState;
}

export interface TaskCatalogPort {
  list(): Promise<Task[]>;
  archived(): Promise<ListArchivedResponseDto>;
  saveOrder(taskIds: readonly string[]): Promise<void>;
  rename(taskId: string, title: string): Promise<void>;
  retitle(taskId: string, retitling: TaskRetitling): Promise<void>;
  turn(taskId: string, state: TaskState): Promise<boolean>;
  pin(taskId: string): Promise<void>;
  unpin(taskId: string): Promise<void>;
  archive(taskId: string, archive: TaskArchive): Promise<boolean>;
  isArchived(taskId: string): Promise<boolean>;
  restore(taskId: string): Promise<Task>;
}
