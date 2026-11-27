import type { TableColumns } from "@repo/db/table-columns/table-columns";

export const DOCUMENT_FILE_STATES = ["tracked", "refused"] as const;

export type DocumentFileState = (typeof DOCUMENT_FILE_STATES)[number];

export interface DocumentFileTable {
  task_id: string;
  path: string;
  stamp: string;
  state: DocumentFileState;
}

export const DOCUMENT_FILE_COLUMNS = {
  task_id: { kind: "text", nullable: false, optional: false },
  path: { kind: "text", nullable: false, optional: false },
  stamp: { kind: "text", nullable: false, optional: false },
  state: { kind: "text", nullable: false, optional: false },
} as const satisfies TableColumns<DocumentFileTable>;
