import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface RestoreRunTable {
  task_id: string;
  session_id: string | null;
  kind: string;
  base: string | null;
  step: string;
  documents: number | null;
  failure: string | null;
  failure_detail: string | null;
  created_at: Date;
  updated_at: Date;
}

export const RESTORE_RUN_COLUMNS = {
  task_id: { kind: "text", nullable: false, optional: false },
  session_id: { kind: "text", nullable: true, optional: true },
  kind: { kind: "text", nullable: false, optional: false },
  base: { kind: "text", nullable: true, optional: true },
  step: { kind: "text", nullable: false, optional: false },
  documents: { kind: "number", nullable: true, optional: true },
  failure: { kind: "text", nullable: true, optional: true },
  failure_detail: { kind: "text", nullable: true, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<RestoreRunTable>;
