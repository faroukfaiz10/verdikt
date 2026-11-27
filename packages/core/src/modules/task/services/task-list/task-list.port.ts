import type {
  TaskAggregate,
  TaskArchive,
  TaskRetitling,
} from "@repo/core/modules/task/domain/task/task.aggregate";
import type { TaskState } from "@repo/core/modules/task/domain/task/task.types";
import type { TaskResponseDto } from "@repo/core/modules/task/mappers/task.response.dto";
import type { ListArchivedResponseDto } from "@repo/core/modules/task/queries/list-archived/list-archived.response.dto";

export const TASK_LIST = Symbol("TASK_LIST");

export interface TaskMove {
  taskId: string;
  beforeTaskId: string | null;
}

export interface TaskRename {
  taskId: string;
  title: string;
}

export interface TaskTurn {
  taskId: string;
  state: TaskState;
}

export interface TaskListPort {
  list(): Promise<TaskResponseDto[]>;
  archived(): Promise<ListArchivedResponseDto>;
  move(move: TaskMove): Promise<void>;
  rename(rename: TaskRename): Promise<void>;
  retitle(taskId: string, retitling: TaskRetitling): Promise<void>;
  turn(turn: TaskTurn): Promise<boolean>;
  pin(taskId: string): Promise<void>;
  unpin(taskId: string): Promise<void>;
  archive(taskId: string, archive: TaskArchive): Promise<boolean>;
  isArchived(taskId: string): Promise<boolean>;
  restore(taskId: string): Promise<TaskResponseDto>;
  applyRemote(tasks: readonly TaskAggregate[]): Promise<void>;
}
