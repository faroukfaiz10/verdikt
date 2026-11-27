import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";

import { ResetPasswordCommand } from "~/accounts/commands/reset-password/reset-password.command";
import type { ResetPasswordResponseDto } from "~/accounts/commands/reset-password/reset-password.response.dto";
import { MembersService } from "~/accounts/members.service";

@CommandHandler(ResetPasswordCommand)
@Injectable()
export class ResetPasswordCommandHandler implements ICommandHandler<ResetPasswordCommand> {
  public constructor(private readonly members: MembersService) {}

  public async execute({
    props,
  }: ResetPasswordCommand): Promise<ResetPasswordResponseDto> {
    return { devicesSignedOut: await this.members.resetPassword(props) };
  }
}
