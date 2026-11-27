import {
  SYNCED_TABLE_COLUMNS,
  type SyncedTable,
} from "@repo/db/synced-table/synced-table";
import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface CommentThreadTable extends SyncedTable {
  task_id: string;
  path: string;
  anchor_json: string;
  resolved_at: Date | null;
  resolved_by: string | null;
}

export const COMMENT_THREAD_COLUMNS = {
  ...SYNCED_TABLE_COLUMNS,
  task_id: { kind: "text", nullable: false, optional: false },
  path: { kind: "text", nullable: false, optional: false },
  anchor_json: { kind: "text", nullable: false, optional: false },
  resolved_at: { kind: "timestamp", nullable: true, optional: true },
  resolved_by: { kind: "text", nullable: true, optional: true },
} as const satisfies TableColumns<CommentThreadTable>;
