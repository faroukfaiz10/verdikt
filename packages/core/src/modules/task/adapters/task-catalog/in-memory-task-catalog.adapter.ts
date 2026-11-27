import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import type {
  SessionStatus,
  SessionView,
} from "@repo/core/modules/session/session.service";
import {
  MOCKUP_ARCHIVED_REPOS,
  MOCKUP_ARCHIVED_SESSIONS,
  MOCKUP_ARCHIVED_TASKS,
} from "@repo/core/modules/task/adapters/task-catalog/mockup-archived.constants";
import {
  MOCKUP_FIRST_TASK_SESSION_TITLES,
  MOCKUP_PINNED_INDEXES,
  MOCKUP_SESSION_STATUSES,
  MOCKUP_SESSION_TITLES,
  MOCKUP_TASK_TITLES,
} from "@repo/core/modules/task/adapters/task-catalog/mockup-tasks.constants";
import type {
  Task,
  TaskCatalogPort,
} from "@repo/core/modules/task/adapters/task-catalog/task-catalog.port";
import {
  TaskAggregate,
  type TaskRetitling,
} from "@repo/core/modules/task/domain/task/task.aggregate";
import type { TaskState } from "@repo/core/modules/task/domain/task/task.types";
import type {
  ArchivedSession,
  ArchivedTask,
  ListArchivedResponseDto,
} from "@repo/core/modules/task/queries/list-archived/list-archived.response.dto";

const CATALOG_ACTIVE_AT = new Date("2026-11-01T09:00:00.000Z");

const DAY_MS = 86_400_000;

const ARCHIVED_IDS = 0x8000_0000_0000;

function hex(value: number, width: number): string {
  return value.toString(16).padStart(width, "0");
}

function taskTitle(index: number): string {
  const titles = MOCKUP_TASK_TITLES.length;
  const title = MOCKUP_TASK_TITLES[index % titles] ?? "";
  return index < titles
    ? title
    : `${title} (${Math.floor(index / titles) + 1})`;
}

function sessionStatuses(index: number): readonly SessionStatus[] {
  return (
    MOCKUP_SESSION_STATUSES.get(index) ??
    Array.from({ length: 1 + (index % 3) }, (): SessionStatus => "idle")
  );
}

function sessionTitle(index: number, position: number): string {
  if (index === 0) {
    return MOCKUP_FIRST_TASK_SESSION_TITLES[position] ?? "";
  }
  const count = sessionStatuses(index).length;
  const titles = MOCKUP_SESSION_TITLES.length;
  return MOCKUP_SESSION_TITLES[(index + count - 1 - position) % titles] ?? "";
}

function makeTask(index: number): Task {
  const statuses = sessionStatuses(index);
  return {
    id: catalogId(index),
    title: taskTitle(index),
    pinned: MOCKUP_PINNED_INDEXES.has(index),
    sessions: statuses.map((status, position) => ({
      id: `${hex(position + 1, 8)}-0000-4000-9000-${hex(index, 12)}`,
      title: sessionTitle(index, position),
      status,
      markedUnread: false,
      state: "on",
      lastActiveAt: CATALOG_ACTIVE_AT,
      conversationMissing: false,
    })),
    state: "on",
  };
}

function catalogId(index: number): string {
  return `00000000-0000-4000-8000-${hex(index, 12)}`;
}

function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

function archivedTask(index: number, now: Date): ArchivedTask {
  const id = catalogId(ARCHIVED_IDS + index);
  const mockup = MOCKUP_ARCHIVED_TASKS[index];
  if (mockup !== undefined) {
    return {
      id,
      title: mockup.title,
      repoName: mockup.repoName,
      sessionCount: mockup.sessionCount,
      documentCount: mockup.documentCount,
      archivedAt: daysBefore(now, mockup.ageInDays),
    };
  }
  const made = index - MOCKUP_ARCHIVED_TASKS.length;
  const title = MOCKUP_TASK_TITLES[made % MOCKUP_TASK_TITLES.length] ?? "";
  return {
    id,
    title: `${title} (archived ${String(made + 1)})`,
    repoName:
      MOCKUP_ARCHIVED_REPOS[made % MOCKUP_ARCHIVED_REPOS.length] ?? null,
    sessionCount: 1 + (made % 3),
    documentCount: made % 5,
    archivedAt: daysBefore(now, 31 + made),
  };
}

function archivedSessions(now: Date): ArchivedSession[] {
  return MOCKUP_ARCHIVED_SESSIONS.map((session, index) => ({
    id: `00000000-0000-4000-9000-${hex(ARCHIVED_IDS + index, 12)}`,
    title: session.title,
    taskId: catalogId(session.taskIndex),
    taskTitle: session.taskTitle,
    repoName: session.repoName,
    archivedAt: daysBefore(now, session.ageInDays),
  }));
}

function copyTask(task: Task): Task {
  return {
    id: task.id,
    title: task.title,
    pinned: task.pinned,
    sessions: task.sessions.map((session): SessionView => ({
      id: session.id,
      title: session.title,
      status: session.status,
      markedUnread: session.markedUnread,
      state: session.state,
      lastActiveAt: session.lastActiveAt,
      conversationMissing: session.conversationMissing,
    })),
    state: task.state,
  };
}

export class InMemoryTaskCatalogAdapter implements TaskCatalogPort {
  private tasks: Task[];
  private readonly archivedTasks = new Map<string, Task>();

  public constructor(
    count: number,
    private readonly now: Date,
  ) {
    this.tasks = Array.from({ length: count }, (_unused, index) =>
      makeTask(index),
    );
  }

  public list(): Promise<Task[]> {
    return Promise.resolve(this.tasks.map(copyTask));
  }

  public archived(): Promise<ListArchivedResponseDto> {
    const count = Math.max(this.tasks.length, MOCKUP_ARCHIVED_TASKS.length);
    return Promise.resolve({
      tasks: Array.from({ length: count }, (_unused, index) =>
        archivedTask(index, this.now),
      ),
      sessions: archivedSessions(this.now),
    });
  }

  public async saveOrder(taskIds: readonly string[]): Promise<void> {
    const byId = new Map(this.tasks.map((task) => [task.id, task]));
    const ordered = taskIds.flatMap((taskId) => byId.get(taskId) ?? []);
    const count = this.tasks.length;
    if (
      taskIds.length !== count ||
      ordered.length !== count ||
      new Set(taskIds).size !== count
    ) {
      throw new ArgumentInvalidException(
        "an order names every task once, and only those",
      );
    }
    this.tasks = ordered;
  }

  public rename(taskId: string, title: string): Promise<void> {
    return this.change(taskId, (task) => {
      task.title = title;
    });
  }

  public retitle(taskId: string, retitling: TaskRetitling): Promise<void> {
    return this.change(taskId, (task) => {
      task.title = TaskAggregate.retitled(task.title, retitling) ?? task.title;
    });
  }

  public async turn(taskId: string, state: TaskState): Promise<boolean> {
    const turned = { changed: false };
    await this.change(taskId, (task) => {
      turned.changed = task.state !== state;
      task.state = state;
    });
    return turned.changed;
  }

  public pin(taskId: string): Promise<void> {
    return this.change(taskId, (task) => {
      task.pinned = true;
    });
  }

  public unpin(taskId: string): Promise<void> {
    return this.change(taskId, (task) => {
      task.pinned = false;
    });
  }

  public archive(taskId: string): Promise<boolean> {
    if (this.archivedTasks.has(taskId)) {
      return Promise.resolve(false);
    }
    return this.change(taskId, (task) => {
      this.archivedTasks.set(task.id, task);
      this.tasks = this.tasks.filter((candidate) => candidate !== task);
    }).then(() => true);
  }

  public isArchived(taskId: string): Promise<boolean> {
    return Promise.resolve(this.archivedTasks.has(taskId));
  }

  public restore(taskId: string): Promise<Task> {
    const archived = this.archivedTasks.get(taskId);
    if (archived !== undefined) {
      this.archivedTasks.delete(taskId);
      archived.state = "off";
      this.tasks = [archived, ...this.tasks];
    }
    const task = this.tasks.find((candidate) => candidate.id === taskId);
    return task === undefined
      ? Promise.reject(new ArgumentInvalidException("no task has this id"))
      : Promise.resolve(copyTask(task));
  }

  private change(taskId: string, write: (task: Task) => void): Promise<void> {
    const task = this.tasks.find((candidate) => candidate.id === taskId);
    if (task === undefined) {
      return Promise.reject(
        new ArgumentInvalidException("no task has this id"),
      );
    }
    write(task);
    return Promise.resolve();
  }
}
