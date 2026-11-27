import { Injectable } from "@nestjs/common";
import { CommandHandler, EventBus, type ICommandHandler } from "@nestjs/cqrs";
import { CreateSessionCommand } from "@repo/core/modules/session/commands/create-session/create-session.command";
import type { CreateSessionResponseDto } from "@repo/core/modules/session/commands/create-session/create-session.response.dto";
import { SessionTurnedOnEvent } from "@repo/core/modules/session/domain/session/session-turned-on.event";
import { SessionService } from "@repo/core/modules/session/session.service";

@CommandHandler(CreateSessionCommand)
@Injectable()
export class CreateSessionCommandHandler implements ICommandHandler<CreateSessionCommand> {
  public constructor(
    private readonly sessions: SessionService,
    private readonly events: EventBus,
  ) {}

  public async execute({
    props,
  }: CreateSessionCommand): Promise<CreateSessionResponseDto> {
    const session = await this.sessions.create(props);
    this.events.publish(new SessionTurnedOnEvent(props.taskId));
    return session;
  }
}
