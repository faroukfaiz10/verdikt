import { Inject, Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { RenameTaskCommand } from "@repo/core/modules/task/commands/rename-task/rename-task.command";
import {
  TASK_LIST,
  type TaskListPort,
} from "@repo/core/modules/task/services/task-list/task-list.port";

@CommandHandler(RenameTaskCommand)
@Injectable()
export class RenameTaskCommandHandler implements ICommandHandler<RenameTaskCommand> {
  public constructor(@Inject(TASK_LIST) private readonly tasks: TaskListPort) {}

  public async execute({ props }: RenameTaskCommand): Promise<void> {
    await this.tasks.rename(props);
  }
}
