import { Command } from "@nestjs/cqrs";
import type { OpenTaskResponseDto } from "@repo/core/modules/open-in/commands/open-task/open-task.response.dto";

export interface OpenTaskProps {
  taskId: string;
  itemId: string;
}

export class OpenTaskCommand extends Command<OpenTaskResponseDto> {
  public constructor(public readonly props: OpenTaskProps) {
    super();
  }
}
