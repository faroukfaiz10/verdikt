import type { TableColumns } from "@repo/db/table-columns/table-columns";

const OUTSIDE_DOCUMENT_STATES = ["offered", "added", "dismissed"] as const;

export type OutsideDocumentState = (typeof OUTSIDE_DOCUMENT_STATES)[number];

export interface OutsideDocumentTable {
  id: string;
  task_id: string;
  path: string;
  state: OutsideDocumentState;
  written_at: Date | null;
  added_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export const OUTSIDE_DOCUMENT_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  task_id: { kind: "text", nullable: false, optional: false },
  path: { kind: "text", nullable: false, optional: false },
  state: { kind: "text", nullable: false, optional: false },
  written_at: { kind: "timestamp", nullable: true, optional: true },
  added_at: { kind: "timestamp", nullable: true, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<OutsideDocumentTable>;
