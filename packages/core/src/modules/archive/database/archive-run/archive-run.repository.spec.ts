import { Module } from "@nestjs/common";
import type { TestingModule } from "@nestjs/testing";
import { ArchiveRunRepository } from "@repo/core/modules/archive/database/archive-run/archive-run.repository";
import {
  ARCHIVE_RUN_REPOSITORY,
  type ArchiveRunRepositoryPort,
} from "@repo/core/modules/archive/database/archive-run/archive-run.repository.port";
import { ARCHIVE_DB } from "@repo/core/modules/archive/database/archive.tables";
import { ArchiveRunAggregate } from "@repo/core/modules/archive/domain/archive-run/archive-run.aggregate";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import {
  startDatabaseUnderTest,
  testDatabaseKind,
} from "@repo/core/test-utils/database-under-test";
import { sqliteMigrations } from "@repo/db/sqlite/sqlite.migrations";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(ARCHIVE_DB),
    { provide: ARCHIVE_RUN_REPOSITORY, useClass: ArchiveRunRepository },
  ],
})
class ArchiveRunFixtureModule {}

const AT = new Date("2026-11-15T10:00:00.000Z");
const LATER = new Date("2026-11-15T10:05:00.000Z");

function taskId(index: number): string {
  return `0190a3c2-7b1e-7c00-8000-${String(index).padStart(12, "0")}`;
}

describe.runIf(testDatabaseKind() === "sqlite")(
  "ArchiveRunRepository, on SQLite only: the archive_run table exists in the host's database alone",
  () => {
    let module: TestingModule;
    let runs: ArchiveRunRepositoryPort;

    beforeEach(async () => {
      const database = await startDatabaseUnderTest("sqlite");
      ({ module } = await createCoreTestingModule({
        dialect: database.dialect(),
        migrations: sqliteMigrations,
        imports: [ArchiveRunFixtureModule],
      }));
      runs = module.get<symbol, ArchiveRunRepositoryPort>(
        ARCHIVE_RUN_REPOSITORY,
      );
    });

    afterEach(async () => {
      await module.close();
    });

    it("keeps a run started at teardown, with or without a repo root", async () => {
      await runs.save([
        ArchiveRunAggregate.start({
          taskId: taskId(1),
          repoRoot: "/code/platform",
          at: AT,
        }),
        ArchiveRunAggregate.start({
          taskId: taskId(2),
          repoRoot: null,
          at: LATER,
        }),
      ]);

      const found = await runs.findAll();

      expect(
        found.map((run) => [run.taskId, run.repoRoot, run.step, run.failure]),
      ).toEqual([
        [taskId(1), "/code/platform", "teardown", null],
        [taskId(2), null, "teardown", null],
      ]);
      expect(found[0]?.createdAt).toEqual(AT);
    });

    it("writes the step a run reached and its failure over the same row", async () => {
      const run = ArchiveRunAggregate.start({
        taskId: taskId(1),
        repoRoot: "/code/platform",
        at: AT,
      });
      await runs.save(run);

      run.reach("removal", LATER);
      run.fail("uncommitted", LATER);
      await runs.save(run);

      const found = await runs.getById(taskId(1));
      expect([found?.step, found?.failure, found?.updatedAt]).toEqual([
        "removal",
        "uncommitted",
        LATER,
      ]);
      expect(found?.createdAt).toEqual(AT);
      await expect(runs.findAll()).resolves.toHaveLength(1);
    });

    it("deletes a run once, and finds no run for a task without one", async () => {
      const run = ArchiveRunAggregate.start({
        taskId: taskId(1),
        repoRoot: null,
        at: AT,
      });
      await runs.save(run);

      await expect(runs.delete(run)).resolves.toBe(true);
      await expect(runs.delete(run)).resolves.toBe(false);
      await expect(runs.getById(taskId(1))).resolves.toBeNull();
    });
  },
);
