import type {
  RestoreFailure,
  RestoreKind,
  RestoreStep,
} from "@repo/core/modules/archive/domain/restore-run/restore-run.types";

export interface RestoreRunResponseDto {
  kind: RestoreKind;
  step: RestoreStep;
  failure: RestoreFailure | null;
  sessionId: string | null;
  worktree: {
    path: string;
    shown: string;
    branch: string;
    base: string | null;
  };
  documents: { count: number | null; folder: string };
  port: number | null;
}

export interface RestoreRunSnapshotResponseDto {
  run: RestoreRunResponseDto | null;
  next: number;
}
