import { Command } from "@nestjs/cqrs";
import type { DeclineScriptResponseDto } from "@repo/core/modules/script/commands/decline-script/decline-script.response.dto";
import type { ScriptName } from "@repo/core/modules/script/script.config";

export interface DeclineScriptProps {
  taskId: string;
  script: ScriptName;
}

export class DeclineScriptCommand extends Command<DeclineScriptResponseDto> {
  public constructor(public readonly props: DeclineScriptProps) {
    super();
  }
}
