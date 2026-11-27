import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { RevokeTrustCommand } from "@repo/core/modules/script/commands/revoke-trust/revoke-trust.command";
import { ScriptTrustService } from "@repo/core/modules/script/services/script-trust/script-trust.service";

@CommandHandler(RevokeTrustCommand)
@Injectable()
export class RevokeTrustCommandHandler implements ICommandHandler<RevokeTrustCommand> {
  public constructor(private readonly trust: ScriptTrustService) {}

  public async execute({ props }: RevokeTrustCommand): Promise<void> {
    await this.trust.revoke(props.repoId);
  }
}
