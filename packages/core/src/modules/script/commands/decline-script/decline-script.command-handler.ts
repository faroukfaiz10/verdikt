import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { DeclineScriptCommand } from "@repo/core/modules/script/commands/decline-script/decline-script.command";
import type { DeclineScriptResponseDto } from "@repo/core/modules/script/commands/decline-script/decline-script.response.dto";
import { ScriptService } from "@repo/core/modules/script/script.service";

@CommandHandler(DeclineScriptCommand)
@Injectable()
export class DeclineScriptCommandHandler implements ICommandHandler<DeclineScriptCommand> {
  public constructor(private readonly scripts: ScriptService) {}

  public execute({
    props,
  }: DeclineScriptCommand): Promise<DeclineScriptResponseDto> {
    return this.scripts.decline(props);
  }
}
