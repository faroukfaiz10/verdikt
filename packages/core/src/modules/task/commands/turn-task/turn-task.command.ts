import { Command } from "@nestjs/cqrs";
import type { TaskState } from "@repo/core/modules/task/domain/task/task.types";

export interface TurnTaskProps {
  taskId: string;
  state: TaskState;
}

export class TurnTaskCommand extends Command<void> {
  public constructor(public readonly props: TurnTaskProps) {
    super();
  }
}
