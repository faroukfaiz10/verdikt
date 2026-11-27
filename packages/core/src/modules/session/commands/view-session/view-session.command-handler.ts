import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ViewSessionCommand } from "@repo/core/modules/session/commands/view-session/view-session.command";
import { SessionService } from "@repo/core/modules/session/session.service";

@CommandHandler(ViewSessionCommand)
@Injectable()
export class ViewSessionCommandHandler implements ICommandHandler<ViewSessionCommand> {
  public constructor(private readonly sessions: SessionService) {}

  public async execute({ props }: ViewSessionCommand): Promise<void> {
    await this.sessions.view(props.sessionId, props.opened);
  }
}
