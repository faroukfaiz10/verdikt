import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";

import { AccountsService } from "~/accounts/accounts.service";
import { RevokeLinkCommand } from "~/accounts/commands/revoke-link/revoke-link.command";

@CommandHandler(RevokeLinkCommand)
@Injectable()
export class RevokeLinkCommandHandler implements ICommandHandler<RevokeLinkCommand> {
  public constructor(private readonly accounts: AccountsService) {}

  public execute({ props }: RevokeLinkCommand): Promise<void> {
    return this.accounts.revokeLink(props.linkId);
  }
}
