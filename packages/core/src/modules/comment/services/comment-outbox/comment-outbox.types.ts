import type { CommentAnchorProps } from "@repo/core/modules/comment/domain/comment-thread/comment-anchor.vo";

type SyncedArgs = {
  id: string;
  visibility: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type CommentThreadSaveArgs = SyncedArgs & {
  taskId: string;
  path: string;
  anchor: CommentAnchorProps;
  resolvedAt: string | null;
  resolvedBy: string | null;
};

export type CommentSaveArgs = SyncedArgs & {
  threadId: string;
  body: string;
  editedAt: string | null;
};

export type CommentArgs = {
  thread: CommentThreadSaveArgs;
  comment: CommentSaveArgs;
};

export type CommentKind = keyof CommentArgs;

export type CommentUploadScope<Kind extends CommentKind = CommentKind> = {
  kind: Kind;
  orgId: string;
  since: Date | null;
};

export type CommentUploadPageInput<Kind extends CommentKind = CommentKind> =
  CommentUploadScope<Kind> & {
    after: { updatedAt: Date; id: string } | null;
    limit: number;
  };

export type CommentOutboxPageInput<Kind extends CommentKind = CommentKind> = {
  kind: Kind;
  orgId: string;
  limit: number;
};

export type CommentAcknowledgeInput = {
  kind: CommentKind;
  orgId: string;
  sent: CommentSent[];
};

export type CommentDropInput = {
  kind: CommentKind;
  orgId: string;
  ids: string[];
};

export type CommentOutboxEntry<Kind extends CommentKind> = {
  args: CommentArgs[Kind];
  revision: number;
};

export type CommentSent = { id: string; revision: number };

export type CommentResolveArgs = {
  id: string;
  resolvedAt: string | null;
  updatedAt: string;
};

export type CommentResolutionEntry = {
  args: CommentResolveArgs;
  revision: number;
};
