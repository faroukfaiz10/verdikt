import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface CommentResolutionOutboxTable {
  org_id: string;
  thread_id: string;
  resolved_at: Date | null;
  updated_at: Date;
  revision: number;
}

export const COMMENT_RESOLUTION_OUTBOX_COLUMNS = {
  org_id: { kind: "text", nullable: false, optional: false },
  thread_id: { kind: "text", nullable: false, optional: false },
  resolved_at: { kind: "timestamp", nullable: true, optional: true },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
  revision: { kind: "number", nullable: false, optional: false },
} as const satisfies TableColumns<CommentResolutionOutboxTable>;
