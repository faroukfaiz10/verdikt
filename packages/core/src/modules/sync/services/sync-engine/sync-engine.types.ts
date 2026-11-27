import type {
  SyncOutboxEntry,
  SyncRow,
  SyncSent,
  SyncUploadPageInput,
} from "@repo/core/libs/sync/sync-outbox";
import type { WriteIdentity } from "@repo/core/modules/preference/preference.service";
import type {
  PushedMutation,
  SyncMutationName,
} from "@repo/core/modules/server/adapters/server-api/server-api.port";

export type SyncArgs = SyncRow;

export interface Lane {
  name: SyncMutationName;
  page(input: SyncUploadPageInput): Promise<readonly SyncArgs[]>;
  outboxPage(orgId: string, limit: number): Promise<readonly SyncOutboxEntry[]>;
  acknowledge(orgId: string, sent: readonly SyncSent[]): Promise<void>;
  drop(orgId: string, ids: readonly string[]): Promise<void>;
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
