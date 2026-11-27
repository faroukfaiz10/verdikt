import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  SHARED_FOLDER_REPOSITORY,
  type SharedFolderRepositoryPort,
} from "@repo/core/modules/team/database/shared-folder/shared-folder.repository.port";
import { SharedFolderAggregate } from "@repo/core/modules/team/domain/shared-folder/shared-folder.aggregate";
import { ListSharedFoldersQuery } from "@repo/core/modules/team/queries/list-shared-folders/list-shared-folders.query";
import { bootTeam, type TeamBed } from "@repo/core/test-utils/team-testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

interface Link {
  index: number;
  memberName: string;
  at: string;
}

function link({ index, memberName, at }: Link) {
  return SharedFolderAggregate.link({
    taskId: `0190a3c2-7b1e-7c00-8000-00000000000${String(index)}`,
    memberTaskId: `0193f5a0-7c1e-7a00-8000-00000000000${String(index)}`,
    memberId: `member-${memberName}`,
    memberName,
    memberTaskTitle: `Their task ${String(index)}`,
    orgId: "org-1",
    at: new Date(at),
  });
}

describe("ListSharedFoldersQuery", () => {
  let directory: string;
  let bed: TeamBed;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "verdikt-shared-folders-"));
    bed = await bootTeam({ directory });
  });

  afterEach(async () => {
    await bed.module.close();
    await rm(directory, { recursive: true, force: true });
  });

  it("lists nothing before any session started from a member task", async () => {
    await expect(
      bed.queries.execute(new ListSharedFoldersQuery()),
    ).resolves.toEqual({ folders: [] });
  });

  it("lists each of my tasks with the member task and the member it reads", async () => {
    await bed.module
      .get<symbol, SharedFolderRepositoryPort>(SHARED_FOLDER_REPOSITORY)
      .save([
        link({ index: 2, memberName: "Linus", at: "2026-11-21T10:00:00.000Z" }),
        link({ index: 1, memberName: "Grace", at: "2026-11-20T10:00:00.000Z" }),
      ]);

    await expect(
      bed.queries.execute(new ListSharedFoldersQuery()),
    ).resolves.toEqual({
      folders: [
        {
          taskId: "0190a3c2-7b1e-7c00-8000-000000000001",
          memberTaskId: "0193f5a0-7c1e-7a00-8000-000000000001",
          memberName: "Grace",
        },
        {
          taskId: "0190a3c2-7b1e-7c00-8000-000000000002",
          memberTaskId: "0193f5a0-7c1e-7a00-8000-000000000002",
          memberName: "Linus",
        },
      ],
    });
  });
});
