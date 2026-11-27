import type {
  Task,
  TaskCatalogPort,
} from "@repo/core/modules/task/adapters/task-catalog/task-catalog.port";
import type { TaskOrderDomainService } from "@repo/core/modules/task/domain/services/task-order/task-order.domain-service";
import type {
  TaskArchive,
  TaskRetitling,
} from "@repo/core/modules/task/domain/task/task.aggregate";
import type { TaskResponseDto } from "@repo/core/modules/task/mappers/task.response.dto";
import type { ListArchivedResponseDto } from "@repo/core/modules/task/queries/list-archived/list-archived.response.dto";
import type {
  TaskListPort,
  TaskMove,
  TaskRename,
  TaskTurn,
} from "@repo/core/modules/task/services/task-list/task-list.port";

function responseOf(task: Task): TaskResponseDto {
  return { ...task, repoName: null, branch: null, worktree: null };
}

export class CatalogTaskListService implements TaskListPort {
  public constructor(
    private readonly catalog: TaskCatalogPort,
    private readonly taskOrder: TaskOrderDomainService,
  ) {}

  public async list(): Promise<TaskResponseDto[]> {
    const tasks = await this.catalog.list();
    return tasks.map((task) => responseOf(task));
  }

  public archived(): Promise<ListArchivedResponseDto> {
    return this.catalog.archived();
  }

  public async move(move: TaskMove): Promise<void> {
    const order = this.taskOrder.move(await this.catalog.list(), move);
    await this.catalog.saveOrder(order.map((task) => task.id));
  }

  public async rename(rename: TaskRename): Promise<void> {
    await this.catalog.rename(rename.taskId, rename.title);
  }

  public async retitle(
    taskId: string,
    retitling: TaskRetitling,
  ): Promise<void> {
    await this.catalog.retitle(taskId, retitling);
  }

  public turn(turn: TaskTurn): Promise<boolean> {
    return this.catalog.turn(turn.taskId, turn.state);
  }

  public async pin(taskId: string): Promise<void> {
    await this.catalog.pin(taskId);
  }

  public async unpin(taskId: string): Promise<void> {
    await this.catalog.unpin(taskId);
  }

  public archive(taskId: string, archive: TaskArchive): Promise<boolean> {
    return this.catalog.archive(taskId, archive);
  }

  public isArchived(taskId: string): Promise<boolean> {
    return this.catalog.isArchived(taskId);
  }

  public async restore(taskId: string): Promise<TaskResponseDto> {
    return responseOf(await this.catalog.restore(taskId));
  }

  public applyRemote(): Promise<void> {
    return Promise.resolve();
  }
}
