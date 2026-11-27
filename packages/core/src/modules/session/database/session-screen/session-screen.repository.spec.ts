import { Module } from "@nestjs/common";
import type { TestingModule } from "@nestjs/testing";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { SessionScreenRepository } from "@repo/core/modules/session/database/session-screen/session-screen.repository";
import {
  SESSION_SCREEN_REPOSITORY,
  type SessionScreenRepositoryPort,
} from "@repo/core/modules/session/database/session-screen/session-screen.repository.port";
import { SESSION_DB } from "@repo/core/modules/session/database/session.tables";
import { SessionScreenAggregate } from "@repo/core/modules/session/domain/session-screen/session-screen.aggregate";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import {
  startDatabaseUnderTest,
  testDatabaseKind,
} from "@repo/core/test-utils/database-under-test";
import { sqliteMigrations } from "@repo/db/sqlite/sqlite.migrations";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(SESSION_DB),
    { provide: SESSION_SCREEN_REPOSITORY, useClass: SessionScreenRepository },
  ],
})
class SessionScreenFixtureModule {}

const TASK = "0190a3c2-7b1e-7c00-8000-000000000001";
const OTHER_TASK = "0190a3c2-7b1e-7c00-8000-000000000002";
const FIRST = "0190a3c2-7b1e-7c00-9000-000000000001";
const SECOND = "0190a3c2-7b1e-7c00-9000-000000000002";
const THIRD = "0190a3c2-7b1e-7c00-9000-000000000003";
const AT = new Date("2026-11-26T10:00:00.000Z");
const LATER = new Date("2026-11-26T11:00:00.000Z");

function kept(
  sessionId: string,
  {
    screen,
    taskId = TASK,
    at = AT,
  }: { screen: string; taskId?: string; at?: Date },
): SessionScreenAggregate {
  return SessionScreenAggregate.keep({ sessionId, taskId, screen, at });
}

describe.runIf(testDatabaseKind() === "sqlite")(
  "SessionScreenRepository, on SQLite only: the session_screen table exists in the host's database alone",
  () => {
    let module: TestingModule;
    let screens: SessionScreenRepositoryPort;

    beforeEach(async () => {
      const database = await startDatabaseUnderTest("sqlite");
      ({ module } = await createCoreTestingModule({
        dialect: database.dialect(),
        migrations: sqliteMigrations,
        imports: [SessionScreenFixtureModule],
      }));
      screens = module.get<symbol, SessionScreenRepositoryPort>(
        SESSION_SCREEN_REPOSITORY,
      );
    });

    afterEach(async () => {
      await module.close();
    });

    it("gives back the last screen of a session as it was kept, and nothing for another session", async () => {
      await screens.save(
        kept(FIRST, { screen: "\u001b[1mDone.\u001b[0m\r\n$ " }),
      );

      expect(await screens.getById(FIRST)).toEqual(
        kept(FIRST, { screen: "\u001b[1mDone.\u001b[0m\r\n$ " }),
      );
      expect(await screens.getById(SECOND)).toBeNull();
    });

    it("replaces the screen of a session kept again, and keeps when it was first kept", async () => {
      await screens.save(kept(FIRST, { screen: "first run" }));

      await screens.save(kept(FIRST, { screen: "second run", at: LATER }));

      const found = await screens.getById(FIRST);
      expect(found?.screen).toBe("second run");
      expect(found?.createdAt).toEqual(AT);
      expect(found?.updatedAt).toEqual(LATER);
      expect(await screens.findAll()).toHaveLength(1);
    });

    it("forgets the screen of one session", async () => {
      const first = kept(FIRST, { screen: "one" });
      await screens.save([first, kept(SECOND, { screen: "two" })]);

      expect(await screens.delete(first)).toBe(true);
      expect(await screens.delete(first)).toBe(false);

      expect((await screens.findAll()).map((each) => each.id)).toEqual([
        SECOND,
      ]);
    });

    it("forgets the screens of every session of a task, and only of that task", async () => {
      await screens.save([
        kept(FIRST, { screen: "one" }),
        kept(SECOND, { screen: "two" }),
        kept(THIRD, { screen: "three", taskId: OTHER_TASK }),
      ]);

      await screens.deleteByTask(TASK);

      expect((await screens.findAll()).map((each) => each.id)).toEqual([THIRD]);
    });
  },
);
