import type { TableColumns } from "@repo/db/table-columns/table-columns";

const SCRIPT_RUN_STATUSES = [
  "waiting",
  "declined",
  "running",
  "passed",
  "failed",
  "absent",
] as const;

export type ScriptRunStatus = (typeof SCRIPT_RUN_STATUSES)[number];

export interface ScriptRunTable {
  id: string;
  task_id: string;
  script: string;
  status: ScriptRunStatus;
  failure: string | null;
  exit_code: number | null;
  signal: string | null;
  fingerprint: string | null;
  started_at: Date | null;
  ended_at: Date | null;
  path_seen: string | null;
  log: string | null;
  created_at: Date;
  updated_at: Date;
}

export const SCRIPT_RUN_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  task_id: { kind: "text", nullable: false, optional: false },
  script: { kind: "text", nullable: false, optional: false },
  status: { kind: "text", nullable: false, optional: false },
  failure: { kind: "text", nullable: true, optional: true },
  exit_code: { kind: "number", nullable: true, optional: true },
  signal: { kind: "text", nullable: true, optional: true },
  fingerprint: { kind: "text", nullable: true, optional: true },
  started_at: { kind: "timestamp", nullable: true, optional: true },
  ended_at: { kind: "timestamp", nullable: true, optional: true },
  path_seen: { kind: "text", nullable: true, optional: true },
  log: { kind: "text", nullable: true, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<ScriptRunTable>;
