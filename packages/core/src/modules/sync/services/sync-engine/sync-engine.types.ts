import type {
  CommentKind,
  CommentOutboxEntry,
  CommentResolutionEntry,
  CommentResolveArgs,
  CommentSaveArgs,
  CommentThreadSaveArgs,
} from "@repo/core/modules/comment/comment.service";
import type {
  DocumentOutboxEntry,
  DocumentSaveArgs,
} from "@repo/core/modules/document/document.service";
import type { WriteIdentity } from "@repo/core/modules/preference/preference.service";
import type {
  PushedMutation,
  SyncMutationName,
} from "@repo/core/modules/server/adapters/server-api/server-api.port";
import type {
  TaskOutboxEntry,
  TaskSaveArgs,
  TaskSent,
  TaskUploadPageInput,
} from "@repo/core/modules/task/task.service";

export type SyncArgs =
  | TaskSaveArgs
  | CommentThreadSaveArgs
  | CommentSaveArgs
  | CommentResolveArgs
  | DocumentSaveArgs;

export type OutboxEntry =
  | TaskOutboxEntry
  | CommentOutboxEntry<CommentKind>
  | CommentResolutionEntry
  | DocumentOutboxEntry;

export interface Lane {
  name: SyncMutationName;
  page(input: TaskUploadPageInput): Promise<readonly SyncArgs[]>;
  outboxPage(orgId: string, limit: number): Promise<readonly OutboxEntry[]>;
  acknowledge(orgId: string, sent: TaskSent[]): Promise<void>;
  drop(orgId: string, ids: string[]): Promise<void>;
  carry(
    identity: WriteIdentity,
    rows: readonly SyncArgs[],
  ): Promise<Carried | null>;
}

export interface Carried {
  rows: readonly SyncArgs[];
  refused: number;
}

export interface PushInput {
  name: SyncMutationName;
  rows: readonly SyncArgs[];
  realign?: boolean;
}

export interface Pushed {
  lastMutationId: number;
  outcomes: readonly PushedMutation["outcome"][];
  applied: boolean;
}
