import { Entity } from "@repo/core/libs/ddd/entity.base";

export interface SharedFolderProps {
  memberTaskId: string;
  memberId: string;
  memberName: string;
  memberTaskTitle: string;
  orgId: string;
}

export interface LinkSharedFolderInput extends SharedFolderProps {
  taskId: string;
  at: Date;
}

export class SharedFolderAggregate extends Entity<SharedFolderProps> {
  public static link({
    taskId,
    at,
    ...props
  }: LinkSharedFolderInput): SharedFolderAggregate {
    return new SharedFolderAggregate({
      id: taskId,
      props,
      createdAt: at,
      updatedAt: at,
    });
  }

  public get taskId(): string {
    return this.id;
  }

  public get memberTaskId(): string {
    return this.props.memberTaskId;
  }

  public get memberId(): string {
    return this.props.memberId;
  }

  public get memberName(): string {
    return this.props.memberName;
  }

  public get memberTaskTitle(): string {
    return this.props.memberTaskTitle;
  }

  public get orgId(): string {
    return this.props.orgId;
  }
}
