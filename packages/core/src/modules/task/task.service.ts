import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import type { SyncOutbox } from "@repo/core/libs/sync/sync-outbox";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import type { WriteIdentity } from "@repo/core/modules/preference/preference.service";
import type { CreateTaskProps } from "@repo/core/modules/task/commands/create-task/create-task.command";
import {
  TASK_REPOSITORY,
  type TaskRepositoryPort,
} from "@repo/core/modules/task/database/task/task.repository.port";
import type {
  TaskAggregate,
  TaskArchive,
} from "@repo/core/modules/task/domain/task/task.aggregate";
import type { TaskState } from "@repo/core/modules/task/domain/task/task.types";
import { TaskMapper } from "@repo/core/modules/task/mappers/task.mapper";
import type { TaskResponseDto } from "@repo/core/modules/task/mappers/task.response.dto";
import {
  type CreateTaskOptions,
  TaskCreationService,
} from "@repo/core/modules/task/services/task-creation/task-creation.service";
import {
  TASK_LIST,
  type TaskListPort,
} from "@repo/core/modules/task/services/task-list/task-list.port";
import { TaskOutboxService } from "@repo/core/modules/task/services/task-outbox/task-outbox.service";
import type {
  TaskOutboxEntry,
  TaskSent,
  TaskSaveArgs,
  TaskUploadPageInput,
  TaskUploadScope,
} from "@repo/core/modules/task/services/task-outbox/task-outbox.types";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";

export type { CreateTaskProps } from "@repo/core/modules/task/commands/create-task/create-task.command";

export type { CreateTaskOptions };

export type {
  TaskOutboxEntry,
  TaskSent,
  TaskArchive,
  TaskResponseDto,
  TaskSaveArgs,
  TaskState,
  TaskUploadPageInput,
  TaskUploadScope,
};

export interface RemoteTaskRows {
  orgId: string;
  rows: readonly Readonly<Record<string, unknown>>[];
}

export interface ShareableTask {
  taskId: string;
  archived: boolean;
}

export interface TaskSummary extends ShareableTask {
  title: string;
  repoName: string;
  branch: string | null;
  state: TaskState;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function summaryOf(task: TaskAggregate): TaskSummary {
  return {
    taskId: task.id,
    archived: task.isArchived(),
    title: task.title,
    repoName: task.repoName,
    branch: task.branch,
    state: task.state,
    archivedAt: task.archivedAt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

@Injectable()
export class TaskService implements OnApplicationBootstrap {
  private readonly logger: LoggerPort;
  readonly #mapper = new TaskMapper();

  public constructor(
    @Inject(TASK_REPOSITORY) private readonly tasks: TaskRepositoryPort,
    @Inject(TASK_LIST) private readonly list: TaskListPort,
    private readonly worktrees: WorktreeService,
    private readonly clock: ClockService,
    private readonly outbox: TaskOutboxService,
    private readonly creation: TaskCreationService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "task" });
  }

  public async onApplicationBootstrap(): Promise<void> {
    try {
      await this.restoreBranches();
    } catch (error) {
      this.logger.error("the branches of new tasks could not be restored", {
        err: error,
      });
    }
  }

  public create(
    props: CreateTaskProps,
    options: CreateTaskOptions,
  ): Promise<TaskResponseDto> {
    return this.creation.create(props, options);
  }

  public async stateOf(taskId: string): Promise<TaskState> {
    return (await this.tasks.getById(taskId))?.state ?? "on";
  }

  public archive(taskId: string, archive: TaskArchive): Promise<boolean> {
    return this.list.archive(taskId, archive);
  }

  public isArchived(taskId: string): Promise<boolean> {
    return this.list.isArchived(taskId);
  }

  public restore(taskId: string): Promise<TaskResponseDto> {
    return this.list.restore(taskId);
  }

  public turnOn(taskId: string): Promise<boolean> {
    return this.list.turn({ taskId, state: "on" });
  }

  public turnOff(taskId: string): Promise<boolean> {
    return this.list.turn({ taskId, state: "off" });
  }

  public syncOutboxes(): readonly SyncOutbox[] {
    return [this.outbox];
  }

  public openOutbox(orgId: string): Promise<void> {
    return this.outbox.open(orgId);
  }

  public closeOutbox(): Promise<void> {
    return this.outbox.close();
  }

  public waiting(orgId: string): Promise<number> {
    return this.outbox.waiting(orgId);
  }

  public restamp(identity: WriteIdentity, limit: number): Promise<boolean> {
    return this.outbox.restamp(identity, limit);
  }

  public uploadPage(input: TaskUploadPageInput): Promise<TaskSaveArgs[]> {
    return this.outbox.uploadPage(input);
  }

  public uploadCount(scope: TaskUploadScope): Promise<number> {
    return this.outbox.uploadCount(scope);
  }

  public outboxPage(orgId: string, limit: number): Promise<TaskOutboxEntry[]> {
    return this.outbox.outboxPage(orgId, limit);
  }

  public acknowledge(orgId: string, sent: readonly TaskSent[]): Promise<void> {
    return this.outbox.acknowledge(orgId, sent);
  }

  public drop(orgId: string, ids: readonly string[]): Promise<void> {
    return this.outbox.drop(orgId, ids);
  }

  public applyRemote({ orgId, rows }: RemoteTaskRows): Promise<void> {
    const tasks = rows.flatMap((row): TaskAggregate[] => {
      const task = this.#mapper.fromRemote({ orgId, row });
      if (task === null) {
        this.logger.warn("a pulled task could not be read, it is skipped");
        return [];
      }
      return [task];
    });
    return this.list.applyRemote(tasks);
  }

  public async shareable(): Promise<ShareableTask[]> {
    const [live, archived] = await Promise.all([
      this.tasks.findAll(),
      this.tasks.findArchived(),
    ]);
    return [
      ...live.map((task) => ({ taskId: task.id, archived: false })),
      ...archived.map((task) => ({ taskId: task.id, archived: true })),
    ];
  }

  public async summaries(): Promise<TaskSummary[]> {
    const [live, archived] = await Promise.all([
      this.tasks.findAll(),
      this.tasks.findArchived(),
    ]);
    return [...live, ...archived].map(summaryOf);
  }

  public async restoreBranches(): Promise<void> {
    const unbranched = (await this.tasks.findAll()).filter(
      (task) => task.branch === null,
    );
    if (unbranched.length === 0) {
      return;
    }
    const worktrees = await this.worktrees.forTasks(
      unbranched.map((task) => task.id),
    );
    const at = this.clock.now();
    const restored = unbranched.filter((task) => {
      const branch = worktrees.get(task.id)?.branch ?? null;
      if (branch === null) {
        return false;
      }
      task.onBranch(branch, at);
      return true;
    });
    if (restored.length > 0) {
      await this.tasks.save(restored);
    }
  }
}
