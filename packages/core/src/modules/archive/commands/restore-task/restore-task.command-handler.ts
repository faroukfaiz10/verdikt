import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ArchiveService } from "@repo/core/modules/archive/archive.service";
import { RestoreTaskCommand } from "@repo/core/modules/archive/commands/restore-task/restore-task.command";
import type { RestoredTaskResponseDto } from "@repo/core/modules/archive/commands/restore-task/restore-task.response.dto";

@CommandHandler(RestoreTaskCommand)
@Injectable()
export class RestoreTaskCommandHandler implements ICommandHandler<RestoreTaskCommand> {
  public constructor(private readonly archives: ArchiveService) {}

  public execute({
    props,
  }: RestoreTaskCommand): Promise<RestoredTaskResponseDto> {
    return this.archives.restore(props.taskId);
  }
}
