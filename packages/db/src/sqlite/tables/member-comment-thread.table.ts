import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface MemberCommentThreadTable {
  id: string;
  org_id: string;
  owner: string;
  task_id: string;
  path: string;
  anchor_json: string;
  resolved_at: Date | null;
  resolved_by: string | null;
  created_at: Date;
  updated_at: Date;
}

export const MEMBER_COMMENT_THREAD_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  org_id: { kind: "text", nullable: false, optional: false },
  owner: { kind: "text", nullable: false, optional: false },
  task_id: { kind: "text", nullable: false, optional: false },
  path: { kind: "text", nullable: false, optional: false },
  anchor_json: { kind: "text", nullable: false, optional: false },
  resolved_at: { kind: "timestamp", nullable: true, optional: true },
  resolved_by: { kind: "text", nullable: true, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<MemberCommentThreadTable>;
