import {
  SKILL_FILE_MAX_BYTES,
  type SkillDiskPort,
} from "@repo/core/modules/skill/adapters/skill-disk/skill-disk.port";
import type { SkillFile } from "@repo/core/modules/skill/domain/skill/skill.types";

export const IN_MEMORY_HOME = "/fake/home";

export class InMemorySkillDiskAdapter implements SkillDiskPort {
  private readonly folders = new Map<string, readonly SkillFile[]>();

  public put(skillsFolder: string, files: readonly SkillFile[]): void {
    this.folders.set(skillsFolder, files);
  }

  public home(): string {
    return IN_MEMORY_HOME;
  }

  public files(skillsFolder: string): Promise<SkillFile[]> {
    const files = this.folders.get(skillsFolder) ?? [];
    return Promise.resolve(
      files.map(({ folder, text }) => ({
        folder,
        text: Buffer.from(text)
          .subarray(0, SKILL_FILE_MAX_BYTES)
          .toString("utf8"),
      })),
    );
  }
}
