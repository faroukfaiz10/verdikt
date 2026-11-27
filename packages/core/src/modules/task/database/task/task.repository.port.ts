import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { TaskAggregate } from "@repo/core/modules/task/domain/task/task.aggregate";

export const TASK_REPOSITORY = Symbol("TASK_REPOSITORY");

export interface TaskRepositoryPort extends RepositoryPort<TaskAggregate> {
  findArchived(): Promise<TaskAggregate[]>;
  applyRemote(tasks: readonly TaskAggregate[]): Promise<void>;
}
