import type { Skill } from "@repo/core/modules/skill/domain/skill/skill.types";

export interface ListSkillsResponseDto {
  skills: Skill[];
}
