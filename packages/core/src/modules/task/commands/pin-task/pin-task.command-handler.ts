import { Inject, Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { PinTaskCommand } from "@repo/core/modules/task/commands/pin-task/pin-task.command";
import {
  TASK_LIST,
  type TaskListPort,
} from "@repo/core/modules/task/services/task-list/task-list.port";

@CommandHandler(PinTaskCommand)
@Injectable()
export class PinTaskCommandHandler implements ICommandHandler<PinTaskCommand> {
  public constructor(@Inject(TASK_LIST) private readonly tasks: TaskListPort) {}

  public async execute({ props }: PinTaskCommand): Promise<void> {
    await this.tasks.pin(props.taskId);
  }
}
