import { Command } from "@nestjs/cqrs";
import type { RestoredTaskResponseDto } from "@repo/core/modules/archive/commands/restore-task/restore-task.response.dto";

export interface RestoreTaskProps {
  taskId: string;
}

export class RestoreTaskCommand extends Command<RestoredTaskResponseDto> {
  public constructor(public readonly props: RestoreTaskProps) {
    super();
  }
}
