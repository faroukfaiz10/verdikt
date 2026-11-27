import { Injectable } from "@nestjs/common";
import { QueryHandler, type IQueryHandler } from "@nestjs/cqrs";
import { GetScriptRunQuery } from "@repo/core/modules/script/queries/get-script-run/get-script-run.query";
import type { GetScriptRunResponseDto } from "@repo/core/modules/script/queries/get-script-run/get-script-run.response.dto";
import { ScriptViewService } from "@repo/core/modules/script/services/script-view/script-view.service";

@QueryHandler(GetScriptRunQuery)
@Injectable()
export class GetScriptRunQueryHandler implements IQueryHandler<GetScriptRunQuery> {
  public constructor(private readonly views: ScriptViewService) {}

  public execute({
    props,
  }: GetScriptRunQuery): Promise<GetScriptRunResponseDto> {
    return this.views.view(props.taskId, props.script);
  }
}
