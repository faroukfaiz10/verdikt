import { Command } from "@nestjs/cqrs";
import type {
  CreateTaskProps,
  TaskResponseDto,
} from "@repo/core/modules/task/task.service";

export interface StartMemberSessionProps {
  task: CreateTaskProps;
  memberTaskId: string;
}

export class StartMemberSessionCommand extends Command<TaskResponseDto> {
  public constructor(public readonly props: StartMemberSessionProps) {
    super();
  }
}
