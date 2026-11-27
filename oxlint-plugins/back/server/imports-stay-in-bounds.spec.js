import { suite } from "../../kit/cases.js";
import { importsStayInBounds as rule } from "./imports-stay-in-bounds.js";
import { inServer } from "./server-sandbox.js";

const desktop = (source) =>
  new RegExp(`^The server never imports \`${source.replaceAll("/", "\\/")}\``);
const outOfSlot = /is not in its slot/;
const sqliteVariant = /^The server runs on Postgres, so it never opens/;
const controller = inServer("health/queries/get-health.controller.ts");

suite(rule, {
  accepts: [
    {
      title: "the composition root wiring modules",
      file: inServer("app.module.ts"),
      source:
        'import { CoreConfigModule } from "@repo/core/modules/config/config.module";\nimport { CoreLoggingModule } from "@repo/core/modules/logging/logging.module";\nimport { postgresMigrations } from "@repo/db/postgres/postgres.migrations";',
    },
    {
      title: "a controller dispatching a query and returning its response DTO",
      file: controller,
      source:
        'import { QueryBus } from "@nestjs/cqrs";\nimport { GetHealthQuery } from "@repo/core/modules/health/queries/get-health/get-health.query";\nimport type { GetHealthResponseDto } from "@repo/core/modules/health/queries/get-health/get-health.response.dto";',
    },
    {
      title: "a command controller sending a core command",
      file: inServer("runs/commands/start-run.controller.ts"),
      source:
        'import { StartRunCommand } from "@repo/core/modules/runs/commands/start-run/start-run.command";',
    },
    {
      title: "core libs at any depth",
      file: inServer("http-logging/http-exception.filter.ts"),
      source:
        'import { EXCEPTION_TO_STATUS_MAP } from "@repo/core/libs/exceptions/exception.codes";\nimport { redact } from "@repo/core/libs/redaction/redact";',
    },
    {
      title: "a file outside the server",
      file: "/work/verdikt/packages/host/src/main.ts",
      source: 'import { app } from "electron";',
    },
    {
      title: "the composition root opening Postgres",
      file: inServer("app.module.ts"),
      source: "CoreDatabaseModule.forPostgres({ migrations });",
    },
  ],
  rejects: [
    {
      title: "the composition root opening the SQLite variant",
      file: inServer("app.module.ts"),
      source: "CoreDatabaseModule.forSqlite({ migrations });",
      problems: [{ says: sqliteVariant }],
    },
    {
      title:
        "desktop packages, through imports, re-exports and dynamic imports",
      file: inServer("main.ts"),
      source:
        'import { app } from "electron";\nimport Database from "better-sqlite3";\nexport { HostModule } from "@repo/host/host.module";\nexport * from "@repo/sdk";\nconst db = await import("@repo/db/sqlite/sqlite.migrations");\nimport type { X } from "@repo/db/sqlite-types";',
      problems: [
        { says: desktop("electron"), line: 1 },
        { says: desktop("better-sqlite3"), line: 2 },
        { says: desktop("@repo/host/host.module"), line: 3 },
        { says: desktop("@repo/sdk"), line: 4 },
        { says: desktop("@repo/db/sqlite/sqlite.migrations"), line: 5 },
        { says: desktop("@repo/db/sqlite-types"), line: 6 },
      ],
    },
    {
      title: "a query misplaced under commands/",
      file: controller,
      source:
        'import { GetHealthQuery } from "@repo/core/modules/health/commands/get-health/get-health.query";',
      problems: [{ says: outOfSlot }],
    },
  ],
});
