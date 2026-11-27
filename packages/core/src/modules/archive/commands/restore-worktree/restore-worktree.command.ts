import { Command } from "@nestjs/cqrs";
import type { RestoredTaskResponseDto } from "@repo/core/modules/archive/commands/restore-task/restore-task.response.dto";
import type { RecreateBranch } from "@repo/core/modules/archive/services/restore-run/restore-run.service";

export interface RestoreWorktreeProps {
  taskId: string;
  branch: RecreateBranch;
}

export class RestoreWorktreeCommand extends Command<RestoredTaskResponseDto> {
  public constructor(public readonly props: RestoreWorktreeProps) {
    super();
  }
}
