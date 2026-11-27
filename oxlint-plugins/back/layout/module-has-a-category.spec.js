import { suite } from "../../kit/cases.js";
import { moduleHasACategory as rule } from "./module-has-a-category.js";
import { plantModules } from "./module-sandbox.js";

const { inCore, inApp } = plantModules({
  modules: [
    "tasks",
    "notifier",
    "health",
    "logging",
    "idle",
    "loose-adapters",
    "database",
    "config",
    "usage",
    "artefacts",
    "comments",
  ],
  files: {
    "tasks/domain/task.aggregate.ts": "",
    "tasks/database/task/task.repository.ts": "",
    "notifier/adapters/notifier/notifier.port.ts": "",
    "health/domain/probe.vo.ts": "",
    "health/queries/status.query.ts": "",
    "health/database/probe/probe.model.ts": "",
    "logging/adapters/sink/sink.port.ts": "",
    "logging/domain/level.vo.ts": "",
    "loose-adapters/adapters/stray.adapter.ts": "",
    "database/database/connection/connection.repository.ts": "",
    "config/adapters/config/config.port.ts": "",
    "config/database/settings/settings.repository.ts": "",
    "config/database/notes/readme.md": "",
    "usage/database/sample/sample.model.ts": "",
    "artefacts/database/blob/blob.repository.ts": "",
    "comments/domain/comment.entity.ts": "",
  },
});
const source = "export class AnyModule {}";

suite(rule, {
  accepts: [
    {
      title: "a business module with domain and database",
      file: inCore("tasks/tasks.module.ts"),
      source,
    },
    {
      title: "a technical module with a capability folder",
      file: inCore("notifier/notifier.module.ts"),
      source,
    },
    {
      title: "an exempt module without own port or repository",
      file: inCore("health/health.module.ts"),
      source,
    },
    {
      title: "an exempt module with a foreign capability and a domain",
      file: inCore("logging/logging.module.ts"),
      source,
    },
    {
      title: "a business module with only a database repository",
      file: inCore("artefacts/artefacts.module.ts"),
      source,
    },
    {
      title: "a root file that is not the module file",
      file: inCore("idle/idle.service.ts"),
      source,
    },
    {
      title: "an app module file",
      file: inApp("idle/idle.module.ts"),
      source,
    },
    {
      title: "a business module with only a database model",
      file: inCore("usage/usage.module.ts"),
      source,
    },
    {
      title: "a business module with only a domain",
      file: inCore("comments/comments.module.ts"),
      source,
    },
    {
      title: "a module file that does not exist on disk",
      file: inCore("ghost/ghost.module.ts"),
      source,
    },
  ],
  rejects: [
    {
      title: "a module holding only its module file",
      file: inCore("idle/idle.module.ts"),
      source,
      problems: [
        { says: /which kind of core module `idle` is/, line: 1, column: 1 },
      ],
    },
    {
      title: "a module whose adapters hold only loose files",
      file: inCore("loose-adapters/loose-adapters.module.ts"),
      source,
      problems: [{ says: /core module `loose-adapters` is\. / }],
    },
    {
      title: "the exempt database module with a repository",
      file: inCore("database/database.module.ts"),
      source,
      problems: [
        {
          says: /`database` sits among the core modules excused.*`database\/connection\/connection\.repository\.ts`/s,
        },
      ],
    },
    {
      title: "the exempt config module with its own port and a repository",
      file: inCore("config/config.module.ts"),
      source,
      problems: [
        {
          says: /`config` sits among the core modules excused.*`adapters\/config\/config\.port\.ts` and `database\/settings\/settings\.repository\.ts`\./s,
        },
      ],
    },
  ],
});
