import { suite } from "../../kit/cases.js";
import { databaseServiceStaysInItsModule as rule } from "./database-service-stays-in-its-module.js";

const modules = "/work/verdikt/packages/core/src/modules";
const whole = /`DatabaseService` holds the whole database/;
const alias = `import { DatabaseService } from "@repo/core/modules/database/database.service";`;

suite(rule, {
  accepts: [
    {
      title: "the database module builds DatabaseService",
      file: `${modules}/database/database.module.ts`,
      source: `import { DatabaseService } from "./database.service";`,
    },
    {
      title: "the database module spec reads the service",
      file: `${modules}/database/database.service.spec.ts`,
      source: alias,
    },
    {
      title: "the tasks module asks the database module for its tables",
      file: `${modules}/tasks/tasks.module.ts`,
      source: `import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";`,
    },
    {
      title: "a file outside packages/core",
      file: "/work/verdikt/packages/host/src/main.ts",
      source: alias,
    },
  ],
  rejects: [
    {
      title: "a repository injects DatabaseService",
      file: `${modules}/tasks/database/task/task.repository.ts`,
      source: alias,
      problems: [{ says: whole, line: 1, column: 1 }],
    },
    {
      title: "a query handler reaches DatabaseService by a relative path",
      file: `${modules}/health/queries/get-health/get-health.query-handler.ts`,
      source: `import type { DatabaseService } from "../../../database/database.service";`,
      problems: [{ says: whole }],
    },
    {
      title: "a test helper outside the modules imports DatabaseService",
      file: "/work/verdikt/packages/core/src/test-utils/core-testing.ts",
      source: alias,
      problems: [{ says: whole }],
    },
  ],
});
