import type { ArchiveOutcome } from "@repo/core/modules/archive/archive.service";

export interface AwaitArchiveResponseDto {
  outcome: ArchiveOutcome;
}
