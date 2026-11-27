import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface TrustedScriptTable {
  id: string;
  root: string;
  script: string;
  fingerprint: string;
  content: string;
  created_at: Date;
  updated_at: Date;
}

export const TRUSTED_SCRIPT_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  root: { kind: "text", nullable: false, optional: false },
  script: { kind: "text", nullable: false, optional: false },
  fingerprint: { kind: "text", nullable: false, optional: false },
  content: { kind: "text", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<TrustedScriptTable>;
