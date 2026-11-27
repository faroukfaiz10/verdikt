import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { TrustScriptCommand } from "@repo/core/modules/script/commands/trust-script/trust-script.command";
import type { TrustScriptResponseDto } from "@repo/core/modules/script/commands/trust-script/trust-script.response.dto";
import { ScriptService } from "@repo/core/modules/script/script.service";

@CommandHandler(TrustScriptCommand)
@Injectable()
export class TrustScriptCommandHandler implements ICommandHandler<TrustScriptCommand> {
  public constructor(private readonly scripts: ScriptService) {}

  public execute({
    props,
  }: TrustScriptCommand): Promise<TrustScriptResponseDto> {
    return this.scripts.approve(props);
  }
}
