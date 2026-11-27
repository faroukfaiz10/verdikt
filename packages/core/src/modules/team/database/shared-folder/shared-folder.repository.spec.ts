import { Module } from "@nestjs/common";
import type { TestingModule } from "@nestjs/testing";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { SharedFolderRepository } from "@repo/core/modules/team/database/shared-folder/shared-folder.repository";
import {
  SHARED_FOLDER_REPOSITORY,
  type SharedFolderRepositoryPort,
} from "@repo/core/modules/team/database/shared-folder/shared-folder.repository.port";
import { TEAM_DB } from "@repo/core/modules/team/database/team.tables";
import { SharedFolderAggregate } from "@repo/core/modules/team/domain/shared-folder/shared-folder.aggregate";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import {
  startDatabaseUnderTest,
  testDatabaseKind,
} from "@repo/core/test-utils/database-under-test";
import { sqliteMigrations } from "@repo/db/sqlite/sqlite.migrations";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(TEAM_DB),
    { provide: SHARED_FOLDER_REPOSITORY, useClass: SharedFolderRepository },
  ],
})
class SharedFolderFixtureModule {}

function link(index: number, at: string): SharedFolderAggregate {
  return SharedFolderAggregate.link({
    taskId: `0190a3c2-7b1e-7c00-8000-00000000000${String(index)}`,
    memberTaskId: `0193f5a0-7c1e-7a00-8000-00000000000${String(index)}`,
    memberId: "member-grace",
    memberName: "Grace",
    memberTaskTitle: `Their task ${String(index)}`,
    orgId: "org-1",
    at: new Date(at),
  });
}

function shown(folder: SharedFolderAggregate | null) {
  return folder === null
    ? null
    : {
        taskId: folder.taskId,
        memberTaskId: folder.memberTaskId,
        memberId: folder.memberId,
        memberName: folder.memberName,
        memberTaskTitle: folder.memberTaskTitle,
        orgId: folder.orgId,
        createdAt: folder.createdAt,
      };
}

describe.runIf(testDatabaseKind() === "sqlite")(
  "SharedFolderRepository, on SQLite only: the links stay on this Mac",
  () => {
    let module: TestingModule;
    let folders: SharedFolderRepositoryPort;

    beforeEach(async () => {
      const database = await startDatabaseUnderTest("sqlite");
      ({ module } = await createCoreTestingModule({
        dialect: database.dialect(),
        migrations: sqliteMigrations,
        imports: [SharedFolderFixtureModule],
      }));
      folders = module.get<symbol, SharedFolderRepositoryPort>(
        SHARED_FOLDER_REPOSITORY,
      );
    });

    afterEach(async () => {
      await module.close();
    });

    it("gives back a saved link by the id of my task", async () => {
      const saved = link(1, "2026-11-20T10:00:00.123Z");

      await folders.save(saved);

      expect(shown(await folders.getById(saved.taskId))).toEqual(shown(saved));
      await expect(folders.getById("unknown")).resolves.toBeNull();
    });

    it("lists the links from the oldest", async () => {
      await folders.save([
        link(2, "2026-11-21T10:00:00.000Z"),
        link(1, "2026-11-20T10:00:00.000Z"),
      ]);

      const all = await folders.findAll();

      expect(all.map(({ taskId }) => taskId)).toEqual([
        "0190a3c2-7b1e-7c00-8000-000000000001",
        "0190a3c2-7b1e-7c00-8000-000000000002",
      ]);
    });

    it("removes a link, and says when there was none", async () => {
      const saved = link(1, "2026-11-20T10:00:00.000Z");
      await folders.save(saved);

      await expect(folders.delete(saved)).resolves.toBe(true);
      await expect(folders.delete(saved)).resolves.toBe(false);
      await expect(folders.findAll()).resolves.toEqual([]);
    });
  },
);
