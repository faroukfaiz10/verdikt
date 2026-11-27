import { Entity } from "@repo/core/libs/ddd/entity.base";

export type OutsideDocumentState = "offered" | "added" | "dismissed";

export type UndoneAdd = "offered" | "forgotten" | "unchanged";

export interface OutsideDocumentProps {
  taskId: string;
  path: string;
  state: OutsideDocumentState;
  writtenAt: Date | null;
  addedAt: Date | null;
}

export interface OutsideDocumentInput {
  taskId: string;
  path: string;
  at: Date;
}

export function outsideDocumentIdOf(taskId: string, path: string): string {
  return `${taskId}:${path}`;
}

export class OutsideDocumentAggregate extends Entity<OutsideDocumentProps> {
  public static offer({
    taskId,
    path,
    at,
  }: OutsideDocumentInput): OutsideDocumentAggregate {
    return new OutsideDocumentAggregate({
      id: outsideDocumentIdOf(taskId, path),
      props: { taskId, path, state: "offered", writtenAt: at, addedAt: null },
      createdAt: at,
      updatedAt: at,
    });
  }

  public static add({
    taskId,
    path,
    at,
  }: OutsideDocumentInput): OutsideDocumentAggregate {
    return new OutsideDocumentAggregate({
      id: outsideDocumentIdOf(taskId, path),
      props: { taskId, path, state: "added", writtenAt: null, addedAt: at },
      createdAt: at,
      updatedAt: at,
    });
  }

  public get taskId(): string {
    return this.props.taskId;
  }

  public get path(): string {
    return this.props.path;
  }

  public get state(): OutsideDocumentState {
    return this.props.state;
  }

  public get writtenAt(): Date | null {
    return this.props.writtenAt;
  }

  public get addedAt(): Date | null {
    return this.props.addedAt;
  }

  public written(at: Date): void {
    this.props.writtenAt = at;
    this.touch(at);
  }

  public add(at: Date): void {
    if (this.props.state === "added") {
      return;
    }
    this.props.state = "added";
    this.props.addedAt = at;
    this.touch(at);
  }

  public dismiss(at: Date): void {
    if (this.props.state !== "offered") {
      return;
    }
    this.props.state = "dismissed";
    this.touch(at);
  }

  public undoAdd(at: Date): UndoneAdd {
    if (this.props.state !== "added") {
      return "unchanged";
    }
    if (this.props.writtenAt === null) {
      return "forgotten";
    }
    this.props.state = "offered";
    this.props.addedAt = null;
    this.touch(at);
    return "offered";
  }
}
