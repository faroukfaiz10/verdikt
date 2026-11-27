import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { CreateTaskCommand } from "@repo/core/modules/task/commands/create-task/create-task.command";
import type { CreateTaskResponseDto } from "@repo/core/modules/task/commands/create-task/create-task.response.dto";
import { TaskCreationService } from "@repo/core/modules/task/services/task-creation/task-creation.service";

@CommandHandler(CreateTaskCommand)
@Injectable()
export class CreateTaskCommandHandler implements ICommandHandler<CreateTaskCommand> {
  public constructor(private readonly creation: TaskCreationService) {}

  public execute({ props }: CreateTaskCommand): Promise<CreateTaskResponseDto> {
    return this.creation.create(props, {});
  }
}
