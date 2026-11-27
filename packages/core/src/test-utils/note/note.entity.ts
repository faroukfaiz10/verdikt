import { Entity } from "@repo/core/libs/ddd/entity.base";
import type { NoteLabels } from "@repo/core/test-utils/note/note.table";
import type { Visibility } from "@repo/db/synced-table/synced-table";

export interface NoteProps {
  orgId: string;
  owner: string;
  visibility: Visibility;
  body: string;
  pinned: boolean;
  labels: NoteLabels;
  deletedAt: Date | null;
}

export class Note extends Entity<NoteProps> {
  public get orgId(): string {
    return this.props.orgId;
  }

  public get owner(): string {
    return this.props.owner;
  }

  public get visibility(): Visibility {
    return this.props.visibility;
  }

  public get body(): string {
    return this.props.body;
  }

  public get pinned(): boolean {
    return this.props.pinned;
  }

  public get labels(): NoteLabels {
    return this.props.labels;
  }

  public get deletedAt(): Date | null {
    return this.props.deletedAt;
  }

  public rewrite(body: string, at: Date): void {
    if (body === this.props.body) {
      return;
    }
    this.props.body = body;
    this.touch(at);
  }

  public delete(at: Date): void {
    if (this.props.deletedAt !== null) {
      return;
    }
    this.props.deletedAt = at;
    this.touch(at);
  }
}
