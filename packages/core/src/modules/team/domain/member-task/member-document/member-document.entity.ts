import { Entity } from "@repo/core/libs/ddd/entity.base";

export interface MemberDocumentProps {
  orgId: string;
  owner: string;
  taskId: string;
  path: string;
  contentHash: string;
  size: number;
}

export class MemberDocumentEntity extends Entity<MemberDocumentProps> {
  public get orgId(): string {
    return this.props.orgId;
  }

  public get owner(): string {
    return this.props.owner;
  }

  public get taskId(): string {
    return this.props.taskId;
  }

  public get path(): string {
    return this.props.path;
  }

  public get contentHash(): string {
    return this.props.contentHash;
  }

  public get size(): number {
    return this.props.size;
  }
}
