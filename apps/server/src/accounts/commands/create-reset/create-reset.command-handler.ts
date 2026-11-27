import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";

import { AccountsService } from "~/accounts/accounts.service";
import { CreateResetCommand } from "~/accounts/commands/create-reset/create-reset.command";
import type { CreateResetResponseDto } from "~/accounts/commands/create-reset/create-reset.response.dto";

@CommandHandler(CreateResetCommand)
@Injectable()
export class CreateResetCommandHandler implements ICommandHandler<CreateResetCommand> {
  public constructor(private readonly accounts: AccountsService) {}

  public execute({
    props,
  }: CreateResetCommand): Promise<CreateResetResponseDto> {
    return this.accounts.createReset(props);
  }
}
