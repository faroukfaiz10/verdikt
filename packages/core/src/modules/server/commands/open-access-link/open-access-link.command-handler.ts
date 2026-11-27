import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { OpenAccessLinkCommand } from "@repo/core/modules/server/commands/open-access-link/open-access-link.command";
import { AccessLinkService } from "@repo/core/modules/server/services/access-link/access-link.service";
import type { AccessLinkTarget } from "@repo/core/modules/server/services/access-link/access-link.types";

@CommandHandler(OpenAccessLinkCommand)
@Injectable()
export class OpenAccessLinkCommandHandler implements ICommandHandler<OpenAccessLinkCommand> {
  public constructor(private readonly accessLinks: AccessLinkService) {}

  public execute({ props }: OpenAccessLinkCommand): Promise<AccessLinkTarget> {
    return Promise.resolve(this.accessLinks.open(props));
  }
}
