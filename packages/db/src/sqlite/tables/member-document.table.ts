import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface MemberDocumentTable {
  id: string;
  org_id: string;
  owner: string;
  task_id: string;
  path: string;
  content_hash: string;
  size: number;
  created_at: Date;
  updated_at: Date;
}

export const MEMBER_DOCUMENT_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  org_id: { kind: "text", nullable: false, optional: false },
  owner: { kind: "text", nullable: false, optional: false },
  task_id: { kind: "text", nullable: false, optional: false },
  path: { kind: "text", nullable: false, optional: false },
  content_hash: { kind: "text", nullable: false, optional: false },
  size: { kind: "number", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<MemberDocumentTable>;
