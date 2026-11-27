import type { SyncStatus } from "@repo/core/modules/sync/domain/sync-status/sync-status.types";

export interface GetSyncStatusResponseDto {
  status: SyncStatus;
  pulled: number;
  next: number;
}
