import {
  chmod,
  mkdir,
  mkdtemp,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  IN_MEMORY_HOME,
  InMemorySkillDiskAdapter,
} from "@repo/core/modules/skill/adapters/skill-disk/in-memory-skill-disk.adapter";
import { NodeSkillDiskAdapter } from "@repo/core/modules/skill/adapters/skill-disk/node-skill-disk.adapter";
import {
  SKILL_FILE_MAX_BYTES,
  type SkillDiskPort,
} from "@repo/core/modules/skill/adapters/skill-disk/skill-disk.port";
import type { SkillFile } from "@repo/core/modules/skill/domain/skill/skill.types";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

interface Disk {
  port: SkillDiskPort;
  root: string;
  home: string;
  write: (skillsFolder: string, files: readonly SkillFile[]) => Promise<void>;
  close: () => Promise<void>;
}

async function realDisk(): Promise<Disk> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "verdikt-skills-")));
  return {
    port: new NodeSkillDiskAdapter(new FakeLoggerAdapter()),
    root,
    home: process.env.HOME ?? "",
    write: async (skillsFolder, files) => {
      await mkdir(skillsFolder, { recursive: true });
      for (const { folder, text } of files) {
        await mkdir(join(skillsFolder, folder), { recursive: true });
        await writeFile(join(skillsFolder, folder, "SKILL.md"), text);
      }
    },
    close: () => rm(root, { recursive: true, force: true }),
  };
}

function memoryDisk(): Promise<Disk> {
  const port = new InMemorySkillDiskAdapter();
  return Promise.resolve({
    port,
    root: "/fake/disk",
    home: IN_MEMORY_HOME,
    write: (skillsFolder, files) => {
      port.put(skillsFolder, files);
      return Promise.resolve();
    },
    close: () => Promise.resolve(),
  });
}

describe.each([
  ["NodeSkillDiskAdapter", realDisk],
  ["InMemorySkillDiskAdapter", memoryDisk],
])("%s", (_name, open) => {
  let disk: Disk;

  beforeEach(async () => {
    disk = await open();
  });

  afterEach(async () => {
    await disk.close();
  });

  it("knows the home folder of the user", () => {
    expect(disk.port.home()).toBe(disk.home);
  });

  it("finds no skill in a folder that does not exist", async () => {
    await expect(disk.port.files(join(disk.root, "nowhere"))).resolves.toEqual(
      [],
    );
  });

  it("reads the SKILL.md of every sub-folder, by folder name, in no promised order", async () => {
    const skills = join(disk.root, "skills");
    await disk.write(skills, [
      { folder: "tdd", text: "---\nname: tdd\n---\nRed, then green.\n" },
      { folder: "create-plan", text: "Plan.\n" },
    ]);

    const read = await disk.port.files(skills);

    expect(read).toHaveLength(2);
    expect(read).toEqual(
      expect.arrayContaining([
        { folder: "create-plan", text: "Plan.\n" },
        { folder: "tdd", text: "---\nname: tdd\n---\nRed, then green.\n" },
      ]),
    );
  });

  it(`reads only the first ${SKILL_FILE_MAX_BYTES} bytes of a large SKILL.md`, async () => {
    const skills = join(disk.root, "skills");
    await disk.write(skills, [
      { folder: "big", text: "a".repeat(SKILL_FILE_MAX_BYTES + 100) },
    ]);

    await expect(disk.port.files(skills)).resolves.toEqual([
      { folder: "big", text: "a".repeat(SKILL_FILE_MAX_BYTES) },
    ]);
  });
});

describe("NodeSkillDiskAdapter on a real disk", () => {
  let root: string;
  let logger: FakeLoggerAdapter;
  let port: NodeSkillDiskAdapter;

  beforeEach(async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), "verdikt-skills-")));
    logger = new FakeLoggerAdapter();
    port = new NodeSkillDiskAdapter(logger);
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("skips a folder without SKILL.md and a file in place of a folder, without a warning", async () => {
    const skills = join(root, "skills");
    await mkdir(join(skills, "empty"), { recursive: true });
    await mkdir(join(skills, "tdd"));
    await writeFile(join(skills, "tdd", "SKILL.md"), "TDD.\n");
    await writeFile(join(skills, "notes.md"), "Not a skill.\n");

    await expect(port.files(skills)).resolves.toEqual([
      { folder: "tdd", text: "TDD.\n" },
    ]);
    expect(logger.entries).toEqual([]);
  });

  it("follows a symbolic link to a skill folder", async () => {
    const skills = join(root, "skills");
    const elsewhere = join(root, "shared", "deploy");
    await mkdir(elsewhere, { recursive: true });
    await writeFile(join(elsewhere, "SKILL.md"), "Deploy.\n");
    await mkdir(skills);
    await symlink(elsewhere, join(skills, "deploy"));

    await expect(port.files(skills)).resolves.toEqual([
      { folder: "deploy", text: "Deploy.\n" },
    ]);
  });

  it("finds no skill in a folder it cannot list, and says so", async () => {
    const skills = join(root, "skills");
    await mkdir(join(skills, "tdd"), { recursive: true });
    await chmod(skills, 0o000);
    const read = await port.files(skills);
    await chmod(skills, 0o755);

    expect(read).toEqual([]);
    expect(logger.entries).toEqual([
      expect.objectContaining({
        level: "warn",
        message: "skills folder unreadable",
      }),
    ]);
  });

  it("skips a SKILL.md it cannot read, and says so", async () => {
    const skills = join(root, "skills");
    await mkdir(join(skills, "odd", "SKILL.md"), { recursive: true });
    await mkdir(join(skills, "tdd"));
    await writeFile(join(skills, "tdd", "SKILL.md"), "TDD.\n");

    await expect(port.files(skills)).resolves.toEqual([
      { folder: "tdd", text: "TDD.\n" },
    ]);
    expect(logger.entries).toEqual([
      expect.objectContaining({
        level: "warn",
        message: "skill file unreadable",
      }),
    ]);
  });
});
