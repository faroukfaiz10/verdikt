import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface RepoTable {
  id: string;
  root: string;
  name: string;
  created_at: Date;
  updated_at: Date;
}

export const REPO_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  root: { kind: "text", nullable: false, optional: false },
  name: { kind: "text", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<RepoTable>;
