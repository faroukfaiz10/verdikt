import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { SetPreferenceCommand } from "@repo/core/modules/preference/commands/set-preference/set-preference.command";
import { PreferenceService } from "@repo/core/modules/preference/preference.service";

@CommandHandler(SetPreferenceCommand)
@Injectable()
export class SetPreferenceCommandHandler implements ICommandHandler<SetPreferenceCommand> {
  public constructor(private readonly preferences: PreferenceService) {}

  public async execute({ props }: SetPreferenceCommand): Promise<void> {
    await this.preferences.set(props.name, props.value);
  }
}
