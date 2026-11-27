import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface SharedFolderTable {
  task_id: string;
  member_task_id: string;
  member_id: string;
  member_name: string;
  member_task_title: string;
  org_id: string;
  created_at: Date;
}

export const SHARED_FOLDER_COLUMNS = {
  task_id: { kind: "text", nullable: false, optional: false },
  member_task_id: { kind: "text", nullable: false, optional: false },
  member_id: { kind: "text", nullable: false, optional: false },
  member_name: { kind: "text", nullable: false, optional: false },
  member_task_title: { kind: "text", nullable: false, optional: false },
  org_id: { kind: "text", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<SharedFolderTable>;
