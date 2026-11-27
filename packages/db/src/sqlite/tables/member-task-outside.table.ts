import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface MemberTaskOutsideTable {
  org_id: string;
  task_id: string;
}

export const MEMBER_TASK_OUTSIDE_COLUMNS = {
  org_id: { kind: "text", nullable: false, optional: false },
  task_id: { kind: "text", nullable: false, optional: false },
} as const satisfies TableColumns<MemberTaskOutsideTable>;
