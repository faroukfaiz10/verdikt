import { CommandBus, CqrsModule } from "@nestjs/cqrs";
import type { TestingModule } from "@nestjs/testing";
import { SetPreferenceCommand } from "@repo/core/modules/preference/commands/set-preference/set-preference.command";
import { CorePreferenceModule } from "@repo/core/modules/preference/preference.module";
import { PreferenceService } from "@repo/core/modules/preference/preference.service";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import { InMemoryDatabaseDialectAdapter } from "@repo/core/test-utils/fake-adapters";
import { sqliteMigrations } from "@repo/db/sqlite/sqlite.migrations";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

describe("SetPreferenceCommandHandler", () => {
  let module: TestingModule;

  beforeEach(async () => {
    ({ module } = await createCoreTestingModule({
      dialect: new InMemoryDatabaseDialectAdapter(),
      migrations: sqliteMigrations,
      imports: [CqrsModule.forRoot(), CorePreferenceModule],
    }));
    await module.init();
  });

  afterEach(async () => {
    await module.close();
  });

  it("sets the theme the command names", async () => {
    await module
      .get(CommandBus)
      .execute(new SetPreferenceCommand({ name: "theme", value: "dark" }));

    await expect(module.get(PreferenceService).get("theme")).resolves.toBe(
      "dark",
    );
  });

  it("marks the first launch done", async () => {
    await module
      .get(CommandBus)
      .execute(
        new SetPreferenceCommand({ name: "firstLaunch", value: "done" }),
      );

    await expect(
      module.get(PreferenceService).get("firstLaunch"),
    ).resolves.toBe("done");
  });

  it("keeps the last repo, the model, the effort and the permission mode the user picked", async () => {
    const repo = "0190a3c2-7b1e-7c00-8000-0000000000aa";
    const bus = module.get(CommandBus);

    await bus.execute(
      new SetPreferenceCommand({ name: "lastRepo", value: repo }),
    );
    await bus.execute(
      new SetPreferenceCommand({ name: "model", value: "sonnet" }),
    );
    await bus.execute(
      new SetPreferenceCommand({ name: "effort", value: "low" }),
    );
    await bus.execute(
      new SetPreferenceCommand({ name: "permissionMode", value: "auto" }),
    );
    await bus.execute(
      new SetPreferenceCommand({ name: "fastMode", value: true }),
    );

    const preferences = module.get(PreferenceService);
    await expect(preferences.get("lastRepo")).resolves.toBe(repo);
    await expect(preferences.get("model")).resolves.toBe("sonnet");
    await expect(preferences.get("effort")).resolves.toBe("low");
    await expect(preferences.get("permissionMode")).resolves.toBe("auto");
    await expect(preferences.get("fastMode")).resolves.toBe(true);
  });
});
