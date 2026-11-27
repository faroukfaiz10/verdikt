import { Module } from "@nestjs/common";
import type { TestingModule } from "@nestjs/testing";
import {
  ARCHIVE_DB,
  type ArchiveDb,
} from "@repo/core/modules/archive/database/archive.tables";
import { RestoreRunRepository } from "@repo/core/modules/archive/database/restore-run/restore-run.repository";
import {
  RESTORE_RUN_REPOSITORY,
  type RestoreRunRepositoryPort,
} from "@repo/core/modules/archive/database/restore-run/restore-run.repository.port";
import { RestoreRunAggregate } from "@repo/core/modules/archive/domain/restore-run/restore-run.aggregate";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import {
  startDatabaseUnderTest,
  testDatabaseKind,
} from "@repo/core/test-utils/database-under-test";
import { sqliteMigrations } from "@repo/db/sqlite/sqlite.migrations";
import { sql } from "kysely";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(ARCHIVE_DB),
    { provide: RESTORE_RUN_REPOSITORY, useClass: RestoreRunRepository },
  ],
})
class RestoreRunFixtureModule {}

const AT = new Date("2026-11-15T10:00:00.000Z");
const LATER = new Date("2026-11-15T10:05:00.000Z");

function taskId(index: number): string {
  return `0190a3c2-7b1e-7c00-8000-${String(index).padStart(12, "0")}`;
}

describe.runIf(testDatabaseKind() === "sqlite")(
  "RestoreRunRepository, on SQLite only: the restore_run table exists in the host's database alone",
  () => {
    let module: TestingModule;
    let runs: RestoreRunRepositoryPort;

    beforeEach(async () => {
      const database = await startDatabaseUnderTest("sqlite");
      ({ module } = await createCoreTestingModule({
        dialect: database.dialect(),
        migrations: sqliteMigrations,
        imports: [RestoreRunFixtureModule],
      }));
      runs = module.get<symbol, RestoreRunRepositoryPort>(
        RESTORE_RUN_REPOSITORY,
      );
    });

    afterEach(async () => {
      await module.close();
    });

    it("keeps a run started at the worktree step, with or without a session", async () => {
      await runs.save([
        RestoreRunAggregate.start({
          kind: "task",
          base: null,
          taskId: taskId(1),
          sessionId: "session-1",
          at: AT,
        }),
        RestoreRunAggregate.start({
          kind: "task",
          base: null,
          taskId: taskId(2),
          sessionId: null,
          at: LATER,
        }),
      ]);

      const found = await runs.findAll();

      expect(
        found.map((run) => [
          run.taskId,
          run.sessionId,
          run.step,
          run.documents,
          run.failure,
        ]),
      ).toEqual([
        [taskId(1), "session-1", "worktree", null, null],
        [taskId(2), null, "worktree", null, null],
      ]);
      expect(found[0]?.createdAt).toEqual(AT);
    });

    it("writes the step, the documents put back and the failure over one row per task", async () => {
      const run = RestoreRunAggregate.start({
        kind: "task",
        base: null,
        taskId: taskId(1),
        sessionId: null,
        at: AT,
      });
      await runs.save(run);

      run.advance("documents", LATER);
      run.putBack(3, LATER);
      run.fail({ cause: "branch-elsewhere", detail: "/code/other" }, LATER);
      await runs.save(run);

      const found = await runs.getById(taskId(1));
      expect([
        found?.step,
        found?.documents,
        found?.failure,
        found?.updatedAt,
      ]).toEqual([
        "documents",
        3,
        { cause: "branch-elsewhere", detail: "/code/other" },
        LATER,
      ]);
      expect(found?.createdAt).toEqual(AT);
      await expect(runs.findAll()).resolves.toHaveLength(1);
    });

    it("starts a failed run over from the worktree step", async () => {
      const run = RestoreRunAggregate.start({
        kind: "task",
        base: null,
        taskId: taskId(1),
        sessionId: null,
        at: AT,
      });
      run.advance("documents", AT);
      run.putBack(2, AT);
      run.fail({ cause: "interrupted", detail: null }, AT);
      await runs.save(run);

      run.restart({
        sessionId: "session-2",
        at: LATER,
        kind: "task",
        base: null,
      });
      await runs.save(run);

      const found = await runs.getById(taskId(1));
      expect([
        found?.sessionId,
        found?.step,
        found?.documents,
        found?.failure,
        found?.hasFailed(),
      ]).toEqual(["session-2", "worktree", null, null, false]);
    });

    it("keeps the kind of a run and the base it starts from, and writes them over on a restart", async () => {
      const run = RestoreRunAggregate.start({
        kind: "worktree",
        base: null,
        taskId: taskId(1),
        sessionId: null,
        at: AT,
      });
      await runs.save(run);
      const kept = await runs.getById(taskId(1));
      expect([kept?.kind, kept?.base]).toEqual(["worktree", null]);

      run.fail({ cause: "branch-missing", detail: null }, AT);
      run.restart({
        sessionId: null,
        at: LATER,
        kind: "new-worktree",
        base: "main",
      });
      await runs.save(run);

      const found = await runs.getById(taskId(1));
      expect([found?.kind, found?.base]).toEqual(["new-worktree", "main"]);
    });

    it("reads a run written before runs had a kind, or with a kind it does not know, as the restore of a task", async () => {
      const db = module.get<symbol, ArchiveDb>(ARCHIVE_DB);
      const at = AT.toISOString();
      await sql`insert into restore_run (task_id, step, created_at, updated_at) values (${taskId(1)}, 'worktree', ${at}, ${at})`.execute(
        db,
      );
      await sql`insert into restore_run (task_id, kind, step, created_at, updated_at) values (${taskId(2)}, 'later', 'worktree', ${at}, ${at})`.execute(
        db,
      );

      const found = await runs.findAll();

      expect(found.map((run) => [run.kind, run.base, run.step])).toEqual([
        ["task", null, "worktree"],
        ["task", null, "worktree"],
      ]);
    });

    it("deletes a run once, and finds no run for a task without one", async () => {
      const run = RestoreRunAggregate.start({
        kind: "task",
        base: null,
        taskId: taskId(1),
        sessionId: null,
        at: AT,
      });
      await runs.save(run);

      await expect(runs.delete(run)).resolves.toBe(true);
      await expect(runs.delete(run)).resolves.toBe(false);
      await expect(runs.getById(taskId(1))).resolves.toBeNull();
    });
  },
);
