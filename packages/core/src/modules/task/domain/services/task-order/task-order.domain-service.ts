import { Injectable } from "@nestjs/common";
import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";

interface TaskMove {
  taskId: string;
  beforeTaskId: string | null;
}

interface OrderedTask {
  id: string;
  pinned: boolean;
}

interface PlacedTask extends OrderedTask {
  position: number;
}

interface Neighbours {
  previous: PlacedTask | null;
  next: PlacedTask | null;
}

@Injectable()
export class TaskOrderDomainService {
  public move<Task extends OrderedTask>(
    tasks: readonly Task[],
    { taskId, beforeTaskId }: TaskMove,
  ): Task[] {
    const task = this.find(tasks, taskId);
    const before =
      beforeTaskId === null ? null : this.find(tasks, beforeTaskId);
    if (before !== null && before.pinned !== task.pinned) {
      throw new ArgumentInvalidException(
        "a task moves only inside its own section",
      );
    }
    if (before === task) {
      return [...tasks];
    }
    const rest = tasks.filter((candidate) => candidate !== task);
    const at =
      before === null
        ? rest.findLastIndex((candidate) => candidate.pinned === task.pinned) +
          1
        : rest.indexOf(before);
    return [...rest.slice(0, at), task, ...rest.slice(at)];
  }

  public top(tasks: readonly PlacedTask[]): number {
    const positions = tasks.map((task) => task.position);
    return positions.length === 0 ? 0 : Math.min(...positions) - 1;
  }

  public positions(
    tasks: readonly PlacedTask[],
    move: TaskMove,
  ): Map<string, number> {
    const ordered = this.move(
      tasks.toSorted((left, right) => left.position - right.position),
      move,
    );
    const index = ordered.findIndex((task) => task.id === move.taskId);
    const task = ordered[index];
    if (task === undefined) {
      return new Map();
    }
    const sameSection = (candidate: PlacedTask) =>
      candidate.pinned === task.pinned;
    const previous = ordered.slice(0, index).findLast(sameSection) ?? null;
    const next = ordered.slice(index + 1).find(sameSection) ?? null;
    const changed = new Map<string, number>();
    if (previous === null && next === null) {
      return changed;
    }
    const position = this.between({ previous, next });
    if (position === null) {
      ordered.forEach((candidate, place) => {
        if (candidate.position !== place) {
          changed.set(candidate.id, place);
        }
      });
    } else if (position !== task.position) {
      changed.set(task.id, position);
    }
    return changed;
  }

  private between({ previous, next }: Neighbours): number | null {
    if (previous === null) {
      return next === null ? null : next.position - 1;
    }
    if (next === null) {
      return previous.position + 1;
    }
    const middle = (previous.position + next.position) / 2;
    return previous.position < middle && middle < next.position ? middle : null;
  }

  private find<Task extends OrderedTask>(
    tasks: readonly Task[],
    taskId: string,
  ): Task {
    const task = tasks.find((candidate) => candidate.id === taskId);
    if (task === undefined) {
      throw new ArgumentInvalidException("no task has this id");
    }
    return task;
  }
}
