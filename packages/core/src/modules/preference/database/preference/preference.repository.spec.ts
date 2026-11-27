import { Module } from "@nestjs/common";
import type { TestingModule } from "@nestjs/testing";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import {
  PREFERENCE_DB,
  type PreferenceDb,
} from "@repo/core/modules/preference/database/preference.tables";
import { PreferenceRepository } from "@repo/core/modules/preference/database/preference/preference.repository";
import {
  PREFERENCE_REPOSITORY,
  type PreferenceRepositoryPort,
} from "@repo/core/modules/preference/database/preference/preference.repository.port";
import { PreferenceAggregate } from "@repo/core/modules/preference/domain/preference/preference.aggregate";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import {
  startDatabaseUnderTest,
  testDatabaseKind,
} from "@repo/core/test-utils/database-under-test";
import { sqliteMigrations } from "@repo/db/sqlite/sqlite.migrations";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(PREFERENCE_DB),
    { provide: PREFERENCE_REPOSITORY, useClass: PreferenceRepository },
  ],
})
class PreferenceFixtureModule {}

const CHOSEN = new Date("2026-11-14T10:00:00.123Z");
const CHANGED = new Date("2026-11-14T11:30:00.456Z");

describe.runIf(testDatabaseKind() === "sqlite")(
  "PreferenceRepository, on SQLite only: the preference table exists in the host's database alone",
  () => {
    let module: TestingModule;
    let preferences: PreferenceRepositoryPort;
    let db: PreferenceDb;

    beforeEach(async () => {
      const database = await startDatabaseUnderTest("sqlite");
      ({ module } = await createCoreTestingModule({
        dialect: database.dialect(),
        migrations: sqliteMigrations,
        imports: [PreferenceFixtureModule],
      }));
      preferences = module.get<symbol, PreferenceRepositoryPort>(
        PREFERENCE_REPOSITORY,
      );
      db = module.get<symbol, PreferenceDb>(PREFERENCE_DB);
    });

    afterEach(async () => {
      await module.close();
    });

    it("gives back a saved preference with its value and dates", async () => {
      await preferences.save(
        PreferenceAggregate.choose({
          name: "theme",
          value: "dark",
          at: CHOSEN,
        }),
      );

      const found = await preferences.getById("theme");

      expect(found?.value()).toBe("dark");
      expect(found?.createdAt).toEqual(CHOSEN);
      expect(found?.updatedAt).toEqual(CHOSEN);
      const row = await db
        .selectFrom("preference")
        .select("value")
        .executeTakeFirstOrThrow();
      expect(row.value).toBe('{"v":1,"value":"dark"}');
    });

    it("updates a preference saved again and keeps when it was first written", async () => {
      await preferences.save(
        PreferenceAggregate.choose({
          name: "theme",
          value: "dark",
          at: CHOSEN,
        }),
      );

      await preferences.save(
        PreferenceAggregate.choose({
          name: "theme",
          value: "light",
          at: CHANGED,
        }),
      );

      const found = await preferences.getById("theme");
      expect(found?.value()).toBe("light");
      expect(found?.createdAt).toEqual(CHOSEN);
      expect(found?.updatedAt).toEqual(CHANGED);
    });

    it("deletes the row itself, and says whether there was one", async () => {
      const preference = PreferenceAggregate.choose({
        name: "theme",
        value: "dark",
        at: CHOSEN,
      });
      await preferences.save(preference);

      await expect(preferences.delete(preference)).resolves.toBe(true);

      await expect(preferences.getById("theme")).resolves.toBeNull();
      await expect(
        db.selectFrom("preference").selectAll().execute(),
      ).resolves.toEqual([]);
      await expect(preferences.delete(preference)).resolves.toBe(false);
    });

    it("ignores a row whose name no preference has, and leaves it in place", async () => {
      await db
        .insertInto("preference")
        .values({
          name: "fontSize",
          value: '{"v":1,"value":14}',
          created_at: CHOSEN,
          updated_at: CHOSEN,
        })
        .execute();
      await preferences.save(
        PreferenceAggregate.choose({
          name: "theme",
          value: "dark",
          at: CHOSEN,
        }),
      );

      const all = await preferences.findAll();

      expect(all.map((preference) => preference.name)).toEqual(["theme"]);
      await expect(preferences.getById("fontSize")).resolves.toBeNull();
      await expect(
        db.selectFrom("preference").select("name").orderBy("name").execute(),
      ).resolves.toEqual([{ name: "fontSize" }, { name: "theme" }]);
    });
  },
);
