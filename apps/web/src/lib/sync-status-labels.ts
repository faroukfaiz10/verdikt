import type { SyncStatus } from "@repo/sdk";

export const SYNC_STATUS_LABELS: Record<
  Exclude<SyncStatus["state"], "solo">,
  string
> = {
  uploading: "Uploading",
  synced: "Synced",
  offline: "Offline",
  paused: "Sync paused",
};
