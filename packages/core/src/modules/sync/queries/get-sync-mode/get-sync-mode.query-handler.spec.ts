import { tmpdir } from "node:os";
import { join } from "node:path";

import { CqrsModule, QueryBus } from "@nestjs/cqrs";
import type { TestingModule } from "@nestjs/testing";
import { CorePreferenceModule } from "@repo/core/modules/preference/preference.module";
import { CoreProcessModule } from "@repo/core/modules/process/process.module";
import { CoreRepoModule } from "@repo/core/modules/repo/repo.module";
import { CoreSecretStoreModule } from "@repo/core/modules/secret-store/secret-store.module";
import { CoreServerModule } from "@repo/core/modules/server/server.module";
import { GetSyncModeQuery } from "@repo/core/modules/sync/queries/get-sync-mode/get-sync-mode.query";
import { CoreSyncModule } from "@repo/core/modules/sync/sync.module";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import { InMemoryDatabaseDialectAdapter } from "@repo/core/test-utils/fake-adapters";
import { withoutComputerName } from "@repo/core/test-utils/server-testing";
import { afterEach, describe, expect, it } from "vitest";

const MUTED = {
  encrypt: () => Promise.resolve(null),
  decrypt: () => Promise.resolve(null),
};

describe("GetSyncModeQueryHandler", () => {
  let module: TestingModule;

  afterEach(async () => {
    await module.close();
  });

  it.each(["fake", "native"])(
    "answers solo with the %s adapters while no server is connected",
    async (adapters) => {
      ({ module } = await createCoreTestingModule({
        dialect: new InMemoryDatabaseDialectAdapter(),
        env: {
          VERDIKT_HOST_ADAPTERS: adapters,
          VERDIKT_DB_PATH: join(tmpdir(), "verdikt-no-such-folder", "app.db"),
        },
        imports: [
          CqrsModule.forRoot(),
          CoreProcessModule.forRoot({ watchdogArgs: [] }),
          CorePreferenceModule,
          CoreRepoModule.forRoot({ pickFolder: () => Promise.resolve(null) }),
          CoreSecretStoreModule.forRoot({ cipher: MUTED }),
          CoreServerModule.forRoot({ scriptFile: null }),
          CoreSyncModule.forRoot({ scriptFile: null }),
        ],
        overrides: withoutComputerName(),
      }));
      await module.init();

      await expect(
        module.get(QueryBus).execute(new GetSyncModeQuery()),
      ).resolves.toEqual({ mode: "solo" });
    },
  );
});
