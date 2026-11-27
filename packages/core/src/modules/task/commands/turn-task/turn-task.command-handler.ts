import { Inject, Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { TurnTaskCommand } from "@repo/core/modules/task/commands/turn-task/turn-task.command";
import {
  TASK_LIST,
  type TaskListPort,
} from "@repo/core/modules/task/services/task-list/task-list.port";

@CommandHandler(TurnTaskCommand)
@Injectable()
export class TurnTaskCommandHandler implements ICommandHandler<TurnTaskCommand> {
  public constructor(@Inject(TASK_LIST) private readonly tasks: TaskListPort) {}

  public async execute({ props }: TurnTaskCommand): Promise<void> {
    await this.tasks.turn(props);
  }
}
