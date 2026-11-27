import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";

import { AccountsService } from "~/accounts/accounts.service";
import { CreateInvitationCommand } from "~/accounts/commands/create-invitation/create-invitation.command";
import type { CreateInvitationResponseDto } from "~/accounts/commands/create-invitation/create-invitation.response.dto";

@CommandHandler(CreateInvitationCommand)
@Injectable()
export class CreateInvitationCommandHandler implements ICommandHandler<CreateInvitationCommand> {
  public constructor(private readonly accounts: AccountsService) {}

  public execute({
    props,
  }: CreateInvitationCommand): Promise<CreateInvitationResponseDto> {
    return this.accounts.createInvitation(props);
  }
}
