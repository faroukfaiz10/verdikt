import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ArchiveService } from "@repo/core/modules/archive/archive.service";
import { RestoreSessionCommand } from "@repo/core/modules/archive/commands/restore-session/restore-session.command";
import type { RestoredSessionResponseDto } from "@repo/core/modules/archive/commands/restore-session/restore-session.response.dto";

@CommandHandler(RestoreSessionCommand)
@Injectable()
export class RestoreSessionCommandHandler implements ICommandHandler<RestoreSessionCommand> {
  public constructor(private readonly archives: ArchiveService) {}

  public execute({
    props,
  }: RestoreSessionCommand): Promise<RestoredSessionResponseDto> {
    return this.archives.restoreSession(props);
  }
}
