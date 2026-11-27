import { Query } from "@nestjs/cqrs";
import type { GetScriptRunResponseDto } from "@repo/core/modules/script/queries/get-script-run/get-script-run.response.dto";
import type { ScriptName } from "@repo/core/modules/script/script.config";

export interface GetScriptRunProps {
  taskId: string;
  script: ScriptName;
}

export class GetScriptRunQuery extends Query<GetScriptRunResponseDto> {
  public constructor(public readonly props: GetScriptRunProps) {
    super();
  }
}
