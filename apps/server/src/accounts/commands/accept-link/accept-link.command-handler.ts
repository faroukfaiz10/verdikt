import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";

import { AccountsService } from "~/accounts/accounts.service";
import { AcceptLinkCommand } from "~/accounts/commands/accept-link/accept-link.command";
import type { AcceptLinkResponseDto } from "~/accounts/commands/accept-link/accept-link.response.dto";
import { MemberResponseMapper } from "~/accounts/dto/member.response.dto";

@CommandHandler(AcceptLinkCommand)
@Injectable()
export class AcceptLinkCommandHandler implements ICommandHandler<AcceptLinkCommand> {
  readonly #members = new MemberResponseMapper();

  public constructor(private readonly accounts: AccountsService) {}

  public async execute({
    props,
  }: AcceptLinkCommand): Promise<AcceptLinkResponseDto> {
    const accepted = await this.accounts.accept(props);
    return {
      sessionToken: accepted.sessionToken,
      expiresAt: accepted.expiresAt,
      member: this.#members.toResponse(accepted.member),
    };
  }
}
