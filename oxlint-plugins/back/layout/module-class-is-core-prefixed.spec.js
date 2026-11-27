import { suite } from "../../kit/cases.js";
import { moduleClassIsCorePrefixed as rule } from "./module-class-is-core-prefixed.js";
import { plantModules } from "./module-sandbox.js";

const { inCore, inApp } = plantModules({
  modules: ["agents", "flow-runner", "search"],
});

suite(rule, {
  accepts: [
    {
      title: "a prefixed class in a one-word module",
      file: inCore("agents/agents.module.ts"),
      source: "@Module({ providers: [] })\nexport class CoreAgentsModule {}",
    },
    {
      title: "a prefixed class in a kebab-case module",
      file: inCore("flow-runner/flow-runner.module.ts"),
      source: "@Module({})\nexport class CoreFlowRunnerModule {}",
    },
    {
      title: "a well-named dynamic module",
      file: inCore("flow-runner/flow-runner.module.ts"),
      source: [
        "@Global()",
        "@Module({})",
        "export class CoreFlowRunnerModule {",
        "  static forFlows() {",
        "    return { module: CoreFlowRunnerModule, providers: [] };",
        "  }",
        "}",
      ].join("\n"),
    },
    {
      title: "an app module without the prefix",
      file: inApp("agents/agents.module.ts"),
      source: "@Module({})\nexport class AgentsModule {}",
    },
    {
      title: "an undecorated helper class next to the module class",
      file: inCore("search/search.module.ts"),
      source:
        "class QueryCursor {}\n@Module({})\nexport class CoreSearchModule {}",
    },
    {
      title: "a module-like name in a service file",
      file: inCore("search/search.service.ts"),
      source: "@Injectable()\nexport class SearchModule {}",
    },
    {
      title: "the spec of the module file",
      file: inCore("search/search.module.spec.ts"),
      source: "@Module({})\nexport class SearchModule {}",
    },
    {
      title: "decorators that are not a bare Module call",
      file: inCore("search/search.module.ts"),
      source:
        "@Module\nexport class Whatever {}\n@nest.Module({})\nexport class Other {}",
    },
    {
      title: "a decorated class expression",
      file: inCore("search/search.module.ts"),
      source: "export const Thing = @Module({}) class Wrong {};",
    },
  ],
  rejects: [
    {
      title: "a class without the Core prefix",
      file: inCore("agents/agents.module.ts"),
      source: "@Module({})\nexport class AgentsModule {}",
      problems: [
        { says: /`AgentsModule`.*`CoreAgentsModule`/s, line: 2, column: 14 },
      ],
    },
    {
      title: "a prefixed class with a pluralised body",
      file: inCore("flow-runner/flow-runner.module.ts"),
      source: "@Module({})\nexport class CoreFlowRunnersModule {}",
      problems: [{ says: /`CoreFlowRunnersModule`.*`CoreFlowRunnerModule`/s }],
    },
    {
      title: "a class named after a vendor",
      file: inCore("search/search.module.ts"),
      source: "@Global()\n@Module({})\nexport class CoreMeilisearchModule {}",
      problems: [{ says: /`CoreMeilisearchModule`.*`CoreSearchModule`/s }],
    },
    {
      title: "an anonymous default module class",
      file: inCore("search/search.module.ts"),
      source: "@Module({})\nexport default class {}",
      problems: [{ says: /an anonymous class/ }],
    },
    {
      title: "two misnamed module classes in one file",
      file: inCore("search/search.module.ts"),
      source:
        "@Module({})\nexport class Indexer {}\n@Module({})\nexport class Ranker {}",
      problems: 2,
    },
  ],
});
