import { Entity } from "@repo/core/libs/ddd/entity.base";
import type { WriteIdentity } from "@repo/core/modules/preference/preference.service";
import type { Visibility } from "@repo/db/synced-table/synced-table";

export interface DocumentProps {
  orgId: string;
  owner: string;
  visibility: Visibility;
  taskId: string;
  path: string;
  contentHash: string;
  size: number;
  deletedAt: Date | null;
}

export interface DocumentContent {
  contentHash: string;
  size: number;
}

export interface DocumentWrite {
  identity: WriteIdentity;
  at: Date;
}

export interface NewDocumentInput extends DocumentWrite, DocumentContent {
  id: string;
  taskId: string;
  path: string;
}

export class DocumentAggregate extends Entity<DocumentProps> {
  public static create({
    id,
    taskId,
    path,
    contentHash,
    size,
    identity,
    at,
  }: NewDocumentInput): DocumentAggregate {
    return new DocumentAggregate({
      id,
      props: {
        orgId: identity.orgId,
        owner: identity.owner,
        visibility: "organization",
        taskId,
        path,
        contentHash,
        size,
        deletedAt: null,
      },
      createdAt: at,
      updatedAt: at,
    });
  }

  public get orgId(): string {
    return this.props.orgId;
  }

  public get owner(): string {
    return this.props.owner;
  }

  public get visibility(): Visibility {
    return this.props.visibility;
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

  public get deletedAt(): Date | null {
    return this.props.deletedAt;
  }

  public get deleted(): boolean {
    return this.props.deletedAt !== null;
  }

  public holds(contentHash: string): boolean {
    return !this.deleted && this.props.contentHash === contentHash;
  }

  public write(
    { contentHash, size }: DocumentContent,
    { identity, at }: DocumentWrite,
  ): void {
    this.props.contentHash = contentHash;
    this.props.size = size;
    this.props.deletedAt = null;
    this.writtenBy({ identity, at });
  }

  public remove({ identity, at }: DocumentWrite): void {
    this.props.deletedAt = at;
    this.writtenBy({ identity, at });
  }

  private writtenBy({ identity, at }: DocumentWrite): void {
    this.props.orgId = identity.orgId;
    this.props.owner = identity.owner;
    this.touch(at);
  }
}
