import type { SyncRefusalCode } from "@repo/server-contract/errors";

type PushResultStatus = "applied" | "already-applied" | "refused";

export interface PushResultDto {
  id: number;
  status: PushResultStatus;
  code: SyncRefusalCode | null;
}

export interface PushMutationsResponseDto {
  results: PushResultDto[];
  lastMutationId: number;
  reached: number;
}
