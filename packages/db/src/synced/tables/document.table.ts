import {
  SYNCED_TABLE_COLUMNS,
  type SyncedTable,
} from "@repo/db/synced-table/synced-table";
import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface DocumentTable extends SyncedTable {
  task_id: string;
  path: string;
  content_hash: string;
  size: number;
}

export const DOCUMENT_COLUMNS = {
  ...SYNCED_TABLE_COLUMNS,
  task_id: { kind: "text", nullable: false, optional: false },
  path: { kind: "text", nullable: false, optional: false },
  content_hash: { kind: "text", nullable: false, optional: false },
  size: { kind: "number", nullable: false, optional: false },
} as const satisfies TableColumns<DocumentTable>;
