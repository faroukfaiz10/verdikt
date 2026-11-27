import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ServerService } from "@repo/core/modules/server/server.service";
import { DisconnectCommand } from "@repo/core/modules/sync/commands/disconnect/disconnect.command";

@CommandHandler(DisconnectCommand)
@Injectable()
export class DisconnectCommandHandler implements ICommandHandler<DisconnectCommand> {
  public constructor(private readonly server: ServerService) {}

  public async execute(_command: DisconnectCommand): Promise<void> {
    await this.server.disconnect();
  }
}
