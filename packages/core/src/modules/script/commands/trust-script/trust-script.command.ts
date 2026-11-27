import { Command } from "@nestjs/cqrs";
import type { TrustScriptResponseDto } from "@repo/core/modules/script/commands/trust-script/trust-script.response.dto";
import type { ScriptName } from "@repo/core/modules/script/script.config";

export interface TrustScriptProps {
  taskId: string;
  script: ScriptName;
  fingerprint: string;
}

export class TrustScriptCommand extends Command<TrustScriptResponseDto> {
  public constructor(public readonly props: TrustScriptProps) {
    super();
  }
}
