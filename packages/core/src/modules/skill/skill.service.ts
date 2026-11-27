import { join } from "node:path";

import { Inject, Injectable } from "@nestjs/common";
import { RepoService } from "@repo/core/modules/repo/repo.service";
import { ShellEnvironmentService } from "@repo/core/modules/shell-environment/shell-environment.service";
import {
  SKILL_DISK_PORT,
  type SkillDiskPort,
} from "@repo/core/modules/skill/adapters/skill-disk/skill-disk.port";
import { SkillCatalogDomainService } from "@repo/core/modules/skill/domain/services/skill-catalog/skill-catalog.domain-service";
import type { Skill } from "@repo/core/modules/skill/domain/skill/skill.types";

const CLAUDE_FOLDER = ".claude";
const SKILLS_FOLDER = "skills";

@Injectable()
export class SkillService {
  public constructor(
    @Inject(SKILL_DISK_PORT) private readonly disk: SkillDiskPort,
    private readonly repos: RepoService,
    private readonly shellEnvironment: ShellEnvironmentService,
    private readonly catalog: SkillCatalogDomainService,
  ) {}

  public async list(repoId: string): Promise<Skill[]> {
    const { root } = await this.repos.get(repoId);
    await this.shellEnvironment.whenUsable();
    const [project, personal] = await Promise.all([
      this.disk.files(join(root, CLAUDE_FOLDER, SKILLS_FOLDER)),
      this.disk.files(join(this.configFolder(), SKILLS_FOLDER)),
    ]);
    return this.catalog.listed({ project, personal });
  }

  private configFolder(): string {
    const configured =
      this.shellEnvironment.agentEnvironment({}).CLAUDE_CONFIG_DIR ?? null;
    return configured === null || configured === ""
      ? join(this.disk.home(), CLAUDE_FOLDER)
      : configured;
  }
}
