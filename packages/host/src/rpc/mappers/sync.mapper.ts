import { DisconnectCommand } from "@repo/core/modules/sync/commands/disconnect/disconnect.command";
import { WakeSyncCommand } from "@repo/core/modules/sync/commands/wake-sync/wake-sync.command";
import { GetSyncAnnouncementQuery } from "@repo/core/modules/sync/queries/get-sync-announcement/get-sync-announcement.query";
import type { GetSyncAnnouncementResponseDto } from "@repo/core/modules/sync/queries/get-sync-announcement/get-sync-announcement.response.dto";
import { GetSyncModeQuery } from "@repo/core/modules/sync/queries/get-sync-mode/get-sync-mode.query";
import type { GetSyncModeResponseDto } from "@repo/core/modules/sync/queries/get-sync-mode/get-sync-mode.response.dto";
import { GetSyncStatusQuery } from "@repo/core/modules/sync/queries/get-sync-status/get-sync-status.query";
import type { GetSyncStatusResponseDto } from "@repo/core/modules/sync/queries/get-sync-status/get-sync-status.response.dto";
import type {
  SyncAnnouncement,
  SyncDone,
  SyncMode,
  SyncStatusSnapshot,
} from "@repo/sdk";

export function toGetSyncModeQuery(): GetSyncModeQuery {
  return new GetSyncModeQuery();
}

export function toSyncMode(sync: GetSyncModeResponseDto): SyncMode {
  return { mode: sync.mode };
}

export function toGetSyncStatusQuery(): GetSyncStatusQuery {
  return new GetSyncStatusQuery();
}

export function toSyncStatusSnapshot({
  status,
  pulled,
  next,
}: GetSyncStatusResponseDto): SyncStatusSnapshot {
  return { status, pulled, next };
}

export function toGetSyncAnnouncementQuery(): GetSyncAnnouncementQuery {
  return new GetSyncAnnouncementQuery();
}

export function toSyncAnnouncement({
  tasks,
  documents,
  comments,
}: GetSyncAnnouncementResponseDto): SyncAnnouncement {
  return { tasks, documents, comments };
}

export function toDisconnectCommand(): DisconnectCommand {
  return new DisconnectCommand();
}

export function toWakeSyncCommand(): WakeSyncCommand {
  return new WakeSyncCommand();
}

export function toSyncDone(_done: void): SyncDone {
  return null;
}
