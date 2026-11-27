import { open, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import {
  SKILL_FILE_MAX_BYTES,
  type SkillDiskPort,
} from "@repo/core/modules/skill/adapters/skill-disk/skill-disk.port";
import type { SkillFile } from "@repo/core/modules/skill/domain/skill/skill.types";

const SKILL_FILE = "SKILL.md";
const NOT_THERE = new Set(["ENOENT", "ENOTDIR"]);

function codeOf(error: unknown): string | null {
  const code: unknown =
    error instanceof Error ? Reflect.get(error, "code") : null;
  return typeof code === "string" ? code : null;
}

function isNotThere(error: unknown): boolean {
  const code = codeOf(error);
  return code !== null && NOT_THERE.has(code);
}

async function readStart(path: string): Promise<string> {
  const handle = await open(path, "r");
  try {
    const buffer = Buffer.alloc(SKILL_FILE_MAX_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, SKILL_FILE_MAX_BYTES, 0);
    return buffer.subarray(0, bytesRead).toString("utf8");
  } finally {
    await handle.close();
  }
}

export class NodeSkillDiskAdapter implements SkillDiskPort {
  public constructor(private readonly logger: Pick<LoggerPort, "warn">) {}

  public home(): string {
    return homedir();
  }

  public async files(skillsFolder: string): Promise<SkillFile[]> {
    const folders = await this.entriesOf(skillsFolder);
    const read = await Promise.all(
      folders.map((folder) => this.fileOf(join(skillsFolder, folder), folder)),
    );
    return read.filter((file) => file !== null);
  }

  private async entriesOf(skillsFolder: string): Promise<string[]> {
    try {
      return await readdir(skillsFolder);
    } catch (error) {
      if (!isNotThere(error)) {
        this.warn("skills folder unreadable", { path: skillsFolder, error });
      }
      return [];
    }
  }

  private async fileOf(
    path: string,
    folder: string,
  ): Promise<SkillFile | null> {
    try {
      return { folder, text: await readStart(join(path, SKILL_FILE)) };
    } catch (error) {
      if (!isNotThere(error)) {
        this.warn("skill file unreadable", { path, error });
      }
      return null;
    }
  }

  private warn(
    message: string,
    { path, error }: { path: string; error: unknown },
  ): void {
    this.logger.warn(message, {
      path,
      code: codeOf(error),
    });
  }
}
