import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface MemberDocumentCopyTable {
  task_id: string;
  path: string;
  org_id: string;
  content_hash: string;
  copied_at: Date;
}

export const MEMBER_DOCUMENT_COPY_COLUMNS = {
  task_id: { kind: "text", nullable: false, optional: false },
  path: { kind: "text", nullable: false, optional: false },
  org_id: { kind: "text", nullable: false, optional: false },
  content_hash: { kind: "text", nullable: false, optional: false },
  copied_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<MemberDocumentCopyTable>;
