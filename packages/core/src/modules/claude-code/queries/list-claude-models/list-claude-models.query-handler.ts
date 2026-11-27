import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ClaudeCodeService } from "@repo/core/modules/claude-code/claude-code.service";
import { ListClaudeModelsQuery } from "@repo/core/modules/claude-code/queries/list-claude-models/list-claude-models.query";
import type { ListClaudeModelsResponseDto } from "@repo/core/modules/claude-code/queries/list-claude-models/list-claude-models.response.dto";

@QueryHandler(ListClaudeModelsQuery)
@Injectable()
export class ListClaudeModelsQueryHandler implements IQueryHandler<ListClaudeModelsQuery> {
  public constructor(private readonly claudeCode: ClaudeCodeService) {}

  public async execute({
    props,
  }: ListClaudeModelsQuery): Promise<ListClaudeModelsResponseDto> {
    const { models, source, hooksOff } = await this.claudeCode.models({
      fresh: props.fresh,
    });
    return {
      models: models.map((model) => ({
        value: model.value,
        displayName: model.displayName,
        description: model.description,
        effortLevels: [...model.effortLevels],
        supportsFastMode: model.supportsFastMode,
        isDefault: model.isDefault,
        disabled: model.disabled,
        version: model.version,
        older: model.older,
        resolvedModel: model.resolvedModel,
      })),
      source,
      hooksOff,
    };
  }
}
