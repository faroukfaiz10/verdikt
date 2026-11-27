import { Query } from "@nestjs/cqrs";
import type { ListClaudeModelsResponseDto } from "@repo/core/modules/claude-code/queries/list-claude-models/list-claude-models.response.dto";

export interface ListClaudeModelsQueryProps {
  fresh: boolean;
}

export class ListClaudeModelsQuery extends Query<ListClaudeModelsResponseDto> {
  public constructor(public readonly props: ListClaudeModelsQueryProps) {
    super();
  }
}
