import { suite } from "../../kit/cases.js";
import { folderFileHasAKnownSuffix as rule } from "./folder-file-has-a-known-suffix.js";
import { plantModules } from "./module-sandbox.js";

const { inCore, inApp } = plantModules({
  modules: ["tasks", "comments"],
  files: { "tasks/scheduler/scheduler.runner.ts": "" },
});
const source = "export const maxAttempts = 3;";
const inTasks = (relative) => inCore(`tasks/${relative}`);
const allShapes =
  /`<name>\.repository\.ts`, `<name>\.in-memory\.repository\.ts`, `<name>\.repository\.port\.ts`, `<name>\.model\.ts`/;

function escapeDots(text) {
  return text.replaceAll(".", "\\.");
}

function rejectShape(fileName, shape) {
  return {
    title: `a database file shaped ${shape}`,
    file: inTasks(`database/task/${fileName}`),
    source,
    problems: [
      {
        says: new RegExp(
          `\`${escapeDots(fileName)}\` in \`tasks/database/task/\` takes the form \`<name>\\.${escapeDots(shape)}\\.ts\``,
        ),
      },
    ],
  };
}

function rejectName(title, fileName, rename) {
  return {
    title,
    file: inTasks(`database/task/${fileName}`),
    source,
    problems: [
      { says: new RegExp(`Rename it to \`${escapeDots(rename)}\`\\.$`) },
    ],
  };
}

suite(rule, {
  accepts: [
    {
      title: "a repository",
      file: inTasks("database/task/task.repository.ts"),
      source,
    },
    {
      title: "a repository port",
      file: inTasks("database/task/task.repository.port.ts"),
      source,
    },
    {
      title: "the in-memory repository the specs use",
      file: inTasks("database/task/task.in-memory.repository.ts"),
      source,
    },
    {
      title: "a domain event beside its aggregate",
      file: inTasks("domain/task/task-created.event.ts"),
      source,
    },
    {
      title: "a model with a kebab-case name",
      file: inTasks("database/task/task-step.model.ts"),
      source,
    },
    {
      title: "a repository spec, left to the spec rule",
      file: inTasks("database/task/task.repository.spec.ts"),
      source,
    },
    {
      title: "a vendor qualifier before the adapter suffix",
      file: inTasks("adapters/runner/runner.claude.adapter.ts"),
      source,
    },
    {
      title: "the module's own port",
      file: inTasks("adapters/tasks/tasks.port.ts"),
      source,
    },
    {
      title: "a client two folders under adapters/",
      file: inTasks("adapters/runner/http/runner-api.client.ts"),
      source,
    },
    {
      title: "a tsx mail template",
      file: inTasks("adapters/mail/templates/task-done.template.tsx"),
      source,
    },
    {
      title: "an aggregate spec in domain/",
      file: inTasks("domain/task.aggregate.spec.ts"),
      source,
    },
    {
      title: "a qualified dto in commands/",
      file: inTasks("commands/assign.request.dto.ts"),
      source,
    },
    {
      title: "a domain service",
      file: inTasks("domain/scheduling.domain-service.ts"),
      source,
    },
    {
      title: "the runner of a runner folder",
      file: inTasks("scheduler/scheduler.runner.ts"),
      source,
    },
    {
      title: "a module root file",
      file: inTasks("tasks.service.ts"),
      source,
    },
    {
      title: "a file in an unknown folder",
      file: inTasks("helpers/whatever.ts"),
      source,
    },
    {
      title: "a suffix-less adapter of an app module",
      file: inApp("tasks/adapters/runner/runner.ts"),
      source,
    },
    {
      title: "a json payload under adapters/",
      file: inTasks("adapters/runner/payload.json"),
      source,
    },
    {
      title: "a directory with no module file",
      file: inCore("unregistered/adapters/thing.ts"),
      source,
    },
  ],
  rejects: [
    rejectShape("task.postgres.repository.ts", "postgres.repository"),
    rejectShape("task.redis.sqlite.repository.ts", "redis.sqlite.repository"),
    rejectShape("task.dual-write.repository.ts", "dual-write.repository"),
    rejectShape("task.cache.repository.ts", "cache.repository"),
    rejectShape("task.cache.port.ts", "cache.port"),
    rejectShape("task.port.ts", "port"),
    rejectShape("task.repository.model.ts", "repository.model"),
    rejectShape("flow.task.repository.ts", "task.repository"),
    rejectShape("flow.task.cache.repository.ts", "task.cache.repository"),
    rejectShape("task.audit.model.ts", "audit.model"),
    rejectName(
      "a mixed snake and pascal name",
      "Task_Step.repository.ts",
      "task-step.repository.ts",
    ),
    rejectName(
      "a pascal-case model name",
      "TaskStep.model.ts",
      "task-step.model.ts",
    ),
    rejectName(
      "a well-shaped repository with a tsx extension",
      "task.repository.tsx",
      "task.repository.ts",
    ),
    {
      title: "a name made only of underscores",
      file: inTasks("database/task/___.repository.ts"),
      source,
      problems: [{ says: /^(?!.*Rename it to).*needs a kebab-case name/s }],
    },
    {
      title: "a bare name nested under adapters/",
      file: inTasks("adapters/runner/http/retry-policy.ts"),
      source,
      problems: [
        {
          says: /`retry-policy\.ts` in `tasks\/adapters\/runner\/http\/` ends without any suffix/,
        },
      ],
    },
    {
      title: "a synonym of adapter",
      file: inTasks("adapters/runner/runner.process-driver.ts"),
      source,
      problems: [{ says: /ends with `process-driver`, a suffix/ }],
    },
    {
      title: "a fake under adapters/",
      file: inTasks("adapters/runner/runner.fake.ts"),
      source,
      problems: [{ says: /ends with `fake`, a suffix `adapters\/`/ }],
    },
    {
      title: "a generator in domain/",
      file: inTasks("domain/task-id.generator.ts"),
      source,
      problems: [{ says: /ends with `generator`.*`aggregate`, `entity`/s }],
    },
    {
      title: "a util in database/ gets the shape guidance",
      file: inTasks("database/task/task.util.ts"),
      source,
      problems: [
        {
          says: new RegExp(
            `^(?!.*<name>\\.port\\.ts).*ends with \`util\`.*${allShapes.source}.*shape table`,
            "s",
          ),
        },
      ],
    },
    {
      title: "a bare tsx template",
      file: inCore("comments/adapters/mail/templates/mention.tsx"),
      source,
      problems: [
        {
          says: /`mention\.tsx` in `comments\/adapters\/mail\/templates\/` ends without any suffix/,
        },
      ],
    },
    {
      title: "the spec of a bare name",
      file: inTasks("services/dispatcher.spec.ts"),
      source,
      problems: [{ says: /ends without any suffix/ }],
    },
    {
      title: "a service in a runner folder",
      file: inTasks("scheduler/tick.service.ts"),
      source,
      problems: [
        {
          says: /ends with `service`, a suffix `scheduler\/` does not accept.*`runner`/s,
        },
      ],
    },
    {
      title: "a types file in queries/",
      file: inTasks("queries/task.types.ts"),
      source,
      problems: [
        { says: /ends with `types`, a suffix `queries\/` does not accept/ },
      ],
    },
  ],
});
