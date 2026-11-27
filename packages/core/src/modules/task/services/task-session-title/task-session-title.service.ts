import { Inject, Injectable } from "@nestjs/common";
import { EventsHandler, type IEventHandler } from "@nestjs/cqrs";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { SessionTitledEvent } from "@repo/core/modules/session/domain/session/session-titled.event";
import {
  TASK_LIST,
  type TaskListPort,
} from "@repo/core/modules/task/services/task-list/task-list.port";

@EventsHandler(SessionTitledEvent)
@Injectable()
export class TaskSessionTitleService implements IEventHandler<SessionTitledEvent> {
  private readonly logger: LoggerPort;

  public constructor(
    @Inject(TASK_LIST) private readonly tasks: TaskListPort,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "task" });
  }

  public async handle({ taskId, from, to }: SessionTitledEvent): Promise<void> {
    try {
      await this.tasks.retitle(taskId, { from, to });
    } catch (error) {
      this.logger.error(
        "the task of a titled session could not take its short title",
        { taskId, err: error },
      );
    }
  }
}
