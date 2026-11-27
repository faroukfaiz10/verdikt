import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ArchiveSessionCommand } from "@repo/core/modules/session/commands/archive-session/archive-session.command";
import { SessionService } from "@repo/core/modules/session/session.service";

@CommandHandler(ArchiveSessionCommand)
@Injectable()
export class ArchiveSessionCommandHandler implements ICommandHandler<ArchiveSessionCommand> {
  public constructor(private readonly sessions: SessionService) {}

  public async execute({ props }: ArchiveSessionCommand): Promise<void> {
    await this.sessions.archive(props.sessionId);
  }
}
