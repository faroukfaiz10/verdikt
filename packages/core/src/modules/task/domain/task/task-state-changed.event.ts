import type { TaskState } from "@repo/core/modules/task/domain/task/task.types";

export class TaskStateChangedEvent {
  public constructor(
    public readonly taskId: string,
    public readonly state: TaskState,
  ) {}
}
