import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { DismissAccessLinkCommand } from "@repo/core/modules/server/commands/dismiss-access-link/dismiss-access-link.command";
import { AccessLinkService } from "@repo/core/modules/server/services/access-link/access-link.service";

@CommandHandler(DismissAccessLinkCommand)
@Injectable()
export class DismissAccessLinkCommandHandler implements ICommandHandler<DismissAccessLinkCommand> {
  public constructor(private readonly accessLinks: AccessLinkService) {}

  public execute(_command: DismissAccessLinkCommand): Promise<void> {
    this.accessLinks.dismiss();
    return Promise.resolve();
  }
}
