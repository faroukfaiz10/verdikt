import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface DocumentOutboxTable {
  org_id: string;
  document_id: string;
  revision: number;
}

export const DOCUMENT_OUTBOX_COLUMNS = {
  org_id: { kind: "text", nullable: false, optional: false },
  document_id: { kind: "text", nullable: false, optional: false },
  revision: { kind: "number", nullable: false, optional: false },
} as const satisfies TableColumns<DocumentOutboxTable>;

export interface DocumentOutboxTargetTable {
  org_id: string;
}

export const DOCUMENT_OUTBOX_TARGET_COLUMNS = {
  org_id: { kind: "text", nullable: false, optional: false },
} as const satisfies TableColumns<DocumentOutboxTargetTable>;
