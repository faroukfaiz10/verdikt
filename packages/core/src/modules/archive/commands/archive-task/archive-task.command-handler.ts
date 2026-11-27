import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ArchiveService } from "@repo/core/modules/archive/archive.service";
import { ArchiveTaskCommand } from "@repo/core/modules/archive/commands/archive-task/archive-task.command";

@CommandHandler(ArchiveTaskCommand)
@Injectable()
export class ArchiveTaskCommandHandler implements ICommandHandler<ArchiveTaskCommand> {
  public constructor(private readonly archives: ArchiveService) {}

  public async execute({ props }: ArchiveTaskCommand): Promise<void> {
    await this.archives.archive(props.taskId);
  }
}
