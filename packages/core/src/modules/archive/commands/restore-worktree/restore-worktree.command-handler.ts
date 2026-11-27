import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ArchiveService } from "@repo/core/modules/archive/archive.service";
import type { RestoredTaskResponseDto } from "@repo/core/modules/archive/commands/restore-task/restore-task.response.dto";
import { RestoreWorktreeCommand } from "@repo/core/modules/archive/commands/restore-worktree/restore-worktree.command";

@CommandHandler(RestoreWorktreeCommand)
@Injectable()
export class RestoreWorktreeCommandHandler implements ICommandHandler<RestoreWorktreeCommand> {
  public constructor(private readonly archives: ArchiveService) {}

  public execute({
    props,
  }: RestoreWorktreeCommand): Promise<RestoredTaskResponseDto> {
    return this.archives.restoreWorktree(props);
  }
}
