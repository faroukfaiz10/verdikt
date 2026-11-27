import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { SaveOpenInCommand } from "@repo/core/modules/open-in/commands/save-open-in/save-open-in.command";
import { OpenInListDomainService } from "@repo/core/modules/open-in/domain/services/open-in-list/open-in-list.domain-service";
import { PreferenceService } from "@repo/core/modules/preference/preference.service";

@CommandHandler(SaveOpenInCommand)
@Injectable()
export class SaveOpenInCommandHandler implements ICommandHandler<SaveOpenInCommand> {
  public constructor(
    private readonly preferences: PreferenceService,
    private readonly list: OpenInListDomainService,
  ) {}

  public async execute({ props }: SaveOpenInCommand): Promise<void> {
    const stored = await this.preferences.get("openIn");
    await this.preferences.set(
      "openIn",
      this.list.toStored(props.items, stored),
    );
  }
}
