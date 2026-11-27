import { Command } from "@nestjs/cqrs";
import type { RunScriptResponseDto } from "@repo/core/modules/script/commands/run-script/run-script.response.dto";
import type { ScriptName } from "@repo/core/modules/script/script.config";

export interface RunScriptProps {
  taskId: string;
  script: ScriptName;
}

export class RunScriptCommand extends Command<RunScriptResponseDto> {
  public constructor(public readonly props: RunScriptProps) {
    super();
  }
}
