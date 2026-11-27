import { Module } from "@nestjs/common";
import { EventBus } from "@nestjs/cqrs";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { CorePreferenceModule } from "@repo/core/modules/preference/preference.module";
import { CoreSessionModule } from "@repo/core/modules/session/session.module";
import { SessionService } from "@repo/core/modules/session/session.service";
import { InMemoryTaskCatalogAdapter } from "@repo/core/modules/task/adapters/task-catalog/in-memory-task-catalog.adapter";
import { CreateTaskCommandHandler } from "@repo/core/modules/task/commands/create-task/create-task.command-handler";
import { MoveTaskCommandHandler } from "@repo/core/modules/task/commands/move-task/move-task.command-handler";
import { PinTaskCommandHandler } from "@repo/core/modules/task/commands/pin-task/pin-task.command-handler";
import { RenameTaskCommandHandler } from "@repo/core/modules/task/commands/rename-task/rename-task.command-handler";
import { TurnTaskCommandHandler } from "@repo/core/modules/task/commands/turn-task/turn-task.command-handler";
import { UnpinTaskCommandHandler } from "@repo/core/modules/task/commands/unpin-task/unpin-task.command-handler";
import { TASK_DB } from "@repo/core/modules/task/database/task.tables";
import { TaskRepository } from "@repo/core/modules/task/database/task/task.repository";
import {
  TASK_REPOSITORY,
  type TaskRepositoryPort,
} from "@repo/core/modules/task/database/task/task.repository.port";
import { TaskOrderDomainService } from "@repo/core/modules/task/domain/services/task-order/task-order.domain-service";
import { ListArchivedQueryHandler } from "@repo/core/modules/task/queries/list-archived/list-archived.query-handler";
import { ListTasksQueryHandler } from "@repo/core/modules/task/queries/list-tasks/list-tasks.query-handler";
import { TaskCreationService } from "@repo/core/modules/task/services/task-creation/task-creation.service";
import { CatalogTaskListService } from "@repo/core/modules/task/services/task-list/catalog-task-list.service";
import { StoredTaskListService } from "@repo/core/modules/task/services/task-list/stored-task-list.service";
import {
  TASK_LIST,
  type TaskListPort,
} from "@repo/core/modules/task/services/task-list/task-list.port";
import { TaskOutboxService } from "@repo/core/modules/task/services/task-outbox/task-outbox.service";
import { TaskSessionTitleService } from "@repo/core/modules/task/services/task-session-title/task-session-title.service";
import { TaskSessionTurnService } from "@repo/core/modules/task/services/task-session-turn/task-session-turn.service";
import { TaskService } from "@repo/core/modules/task/task.service";
import { CoreWorktreeModule } from "@repo/core/modules/worktree/worktree.module";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";

@Module({
  imports: [CoreWorktreeModule, CorePreferenceModule, CoreSessionModule],
  providers: [
    CoreDatabaseModule.provideTables(TASK_DB),
    { provide: TASK_REPOSITORY, useClass: TaskRepository },
    {
      provide: TASK_LIST,
      useFactory: (
        config: CoreConfigService,
        tasks: TaskRepositoryPort,
        worktrees: WorktreeService,
        sessions: SessionService,
        taskOrder: TaskOrderDomainService,
        clock: ClockService,
        events: EventBus,
      ): TaskListPort => {
        const fakeTaskCount = config.getFakeTaskCount();
        return fakeTaskCount === null
          ? new StoredTaskListService(
              tasks,
              worktrees,
              sessions,
              taskOrder,
              clock,
              events,
            )
          : new CatalogTaskListService(
              new InMemoryTaskCatalogAdapter(fakeTaskCount, clock.now()),
              taskOrder,
            );
      },
      inject: [
        CoreConfigService,
        TASK_REPOSITORY,
        WorktreeService,
        SessionService,
        TaskOrderDomainService,
        ClockService,
        EventBus,
      ],
    },
    TaskOrderDomainService,
    TaskOutboxService,
    TaskCreationService,
    TaskService,
    ListTasksQueryHandler,
    ListArchivedQueryHandler,
    MoveTaskCommandHandler,
    CreateTaskCommandHandler,
    RenameTaskCommandHandler,
    TurnTaskCommandHandler,
    PinTaskCommandHandler,
    UnpinTaskCommandHandler,
    TaskSessionTurnService,
    TaskSessionTitleService,
  ],
  exports: [TaskService],
})
export class CoreTaskModule {}
