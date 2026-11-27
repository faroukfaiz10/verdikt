import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface ArchiveRunTable {
  task_id: string;
  repo_root: string | null;
  step: string;
  failure: string | null;
  created_at: Date;
  updated_at: Date;
}

export const ARCHIVE_RUN_COLUMNS = {
  task_id: { kind: "text", nullable: false, optional: false },
  repo_root: { kind: "text", nullable: true, optional: true },
  step: { kind: "text", nullable: false, optional: false },
  failure: { kind: "text", nullable: true, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<ArchiveRunTable>;
