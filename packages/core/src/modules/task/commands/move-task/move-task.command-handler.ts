import { Inject, Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { MoveTaskCommand } from "@repo/core/modules/task/commands/move-task/move-task.command";
import {
  TASK_LIST,
  type TaskListPort,
} from "@repo/core/modules/task/services/task-list/task-list.port";

@CommandHandler(MoveTaskCommand)
@Injectable()
export class MoveTaskCommandHandler implements ICommandHandler<MoveTaskCommand> {
  public constructor(@Inject(TASK_LIST) private readonly tasks: TaskListPort) {}

  public async execute({ props }: MoveTaskCommand): Promise<void> {
    await this.tasks.move(props);
  }
}
