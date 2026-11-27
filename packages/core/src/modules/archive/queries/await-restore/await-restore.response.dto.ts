import type { RestoreStep } from "@repo/core/modules/archive/domain/restore-run/restore-run.types";

export type AwaitRestoreResponseDto =
  | { outcome: "done"; path: string; shown: string }
  | { outcome: "failed"; step: RestoreStep }
  | { outcome: "none" };
