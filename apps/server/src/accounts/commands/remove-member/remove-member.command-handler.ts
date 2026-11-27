import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";

import { RemoveMemberCommand } from "~/accounts/commands/remove-member/remove-member.command";
import type { RemoveMemberResponseDto } from "~/accounts/commands/remove-member/remove-member.response.dto";
import { MembersService } from "~/accounts/members.service";

@CommandHandler(RemoveMemberCommand)
@Injectable()
export class RemoveMemberCommandHandler implements ICommandHandler<RemoveMemberCommand> {
  public constructor(private readonly members: MembersService) {}

  public async execute({
    props,
  }: RemoveMemberCommand): Promise<RemoveMemberResponseDto> {
    return { devicesSignedOut: await this.members.remove(props) };
  }
}
