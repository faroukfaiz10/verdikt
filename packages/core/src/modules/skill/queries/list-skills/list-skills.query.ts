import { Query } from "@nestjs/cqrs";
import type { ListSkillsResponseDto } from "@repo/core/modules/skill/queries/list-skills/list-skills.response.dto";

export interface ListSkillsProps {
  repoId: string;
}

export class ListSkillsQuery extends Query<ListSkillsResponseDto> {
  public constructor(public readonly props: ListSkillsProps) {
    super();
  }
}
