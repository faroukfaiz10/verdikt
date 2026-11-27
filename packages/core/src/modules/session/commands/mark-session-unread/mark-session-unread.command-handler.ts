import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { MarkSessionUnreadCommand } from "@repo/core/modules/session/commands/mark-session-unread/mark-session-unread.command";
import { SessionService } from "@repo/core/modules/session/session.service";

@CommandHandler(MarkSessionUnreadCommand)
@Injectable()
export class MarkSessionUnreadCommandHandler implements ICommandHandler<MarkSessionUnreadCommand> {
  public constructor(private readonly sessions: SessionService) {}

  public async execute({ props }: MarkSessionUnreadCommand): Promise<void> {
    await this.sessions.markUnread(props.sessionId);
  }
}
