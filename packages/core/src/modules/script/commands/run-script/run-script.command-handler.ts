import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { RunScriptCommand } from "@repo/core/modules/script/commands/run-script/run-script.command";
import type { RunScriptResponseDto } from "@repo/core/modules/script/commands/run-script/run-script.response.dto";
import { ScriptService } from "@repo/core/modules/script/script.service";

@CommandHandler(RunScriptCommand)
@Injectable()
export class RunScriptCommandHandler implements ICommandHandler<RunScriptCommand> {
  public constructor(private readonly scripts: ScriptService) {}

  public execute({ props }: RunScriptCommand): Promise<RunScriptResponseDto> {
    return this.scripts.run(props.taskId, props.script);
  }
}
