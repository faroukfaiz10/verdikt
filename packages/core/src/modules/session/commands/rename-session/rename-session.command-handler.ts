import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { RenameSessionCommand } from "@repo/core/modules/session/commands/rename-session/rename-session.command";
import { SessionService } from "@repo/core/modules/session/session.service";

@CommandHandler(RenameSessionCommand)
@Injectable()
export class RenameSessionCommandHandler implements ICommandHandler<RenameSessionCommand> {
  public constructor(private readonly sessions: SessionService) {}

  public async execute({ props }: RenameSessionCommand): Promise<void> {
    await this.sessions.rename(props.sessionId, props.title);
  }
}
