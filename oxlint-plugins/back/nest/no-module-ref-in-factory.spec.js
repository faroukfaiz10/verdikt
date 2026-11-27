import { suite } from "../../kit/cases.js";
import { noModuleRefInFactory as rule } from "./no-module-ref-in-factory.js";

const quotes = (call) => [
  {
    says: new RegExp(
      `${call.replace(".", "\\.")}\\(\\.\\.\\.\\).*useFactory`,
      "s",
    ),
  },
];

suite(rule, {
  accepts: [
    {
      title:
        "The session repository factory gets its store and mapper from inject",
      file: "core-session.module.ts",
      source: [
        "export const sessionRepositoryProvider = {",
        "  provide: SESSION_REPOSITORY,",
        "  useFactory: (store: SessionStore, mapper: SessionMapper) => new SessionRepository(store, mapper),",
        "  inject: [SessionStore, SessionMapper],",
        "};",
      ].join("\n"),
    },
    {
      title:
        "The agent dispatcher looks a handler up through ModuleRef per request",
      file: "agent-dispatch.service.ts",
      source: [
        "@Injectable()",
        "export class AgentDispatchService {",
        "  constructor(private readonly moduleRef: ModuleRef) {}",
        "  pick(agent: Agent) {",
        "    return this.moduleRef.get(agent.runner);",
        "  }",
        "}",
      ].join("\n"),
    },
    {
      title: "The flow runner factory reads a runner from an injected map",
      file: "core-flow.module.ts",
      source: [
        "export const flowRunnerProvider = {",
        "  provide: FLOW_RUNNER,",
        "  useFactory: (runners: Map<string, FlowRunner>) => runners.get('sequential'),",
        "  inject: [FLOW_RUNNERS],",
        "};",
      ].join("\n"),
    },
    {
      title: "A free function resolves the session store from a ModuleRef",
      file: "resolve-store.ts",
      source:
        "export const resolveStore = (moduleRef: ModuleRef) => moduleRef.get(SessionStore);",
    },
    {
      title:
        "The tools factory maps sources with a callback that reuses the moduleRef name",
      file: "core-agent.module.ts",
      source: [
        "export const toolsProvider = {",
        "  provide: AGENT_TOOLS,",
        "  useFactory: (moduleRef: ModuleRef, tools: ToolSpec[]) => tools.map((moduleRef) => moduleRef.get()),",
        "  inject: [ModuleRef, TOOL_SPECS],",
        "};",
      ].join("\n"),
    },
    {
      title: "The tools callback declares its own moduleRef before calling get",
      file: "core-agent.module.ts",
      source: [
        "export const toolsProvider = {",
        "  provide: AGENT_TOOLS,",
        "  useFactory: (moduleRef: ModuleRef, tools: ToolSpec[]) =>",
        "    tools.map((tool) => {",
        "      const moduleRef = tool.container;",
        "      return moduleRef.get(tool.token);",
        "    }),",
        "  inject: [ModuleRef, TOOL_SPECS],",
        "};",
      ].join("\n"),
    },
    {
      title: "The task factory pulls moduleRef out of a destructured argument",
      file: "core-task.module.ts",
      source:
        "export const taskProvider = { useFactory: ({ moduleRef }) => moduleRef.get(TaskStore), inject: [ModuleRef] };",
    },
    {
      title: "The task factory calls get on this.ref",
      file: "core-task.module.ts",
      source:
        "export const taskProvider = { useFactory: (ref: ModuleRef) => this.ref.get(TaskStore) };",
    },
    {
      title: "The task factory reaches get through a bracketed key",
      file: "core-task.module.ts",
      source:
        "export const taskProvider = { useFactory: (ref: ModuleRef) => ref['get'](TaskStore) };",
    },
    {
      title: "The task provider names its factory with a computed key",
      file: "core-task.module.ts",
      source:
        "export const taskProvider = { [useFactory]: (ref: ModuleRef) => ref.get(TaskStore) };",
    },
  ],
  rejects: [
    {
      title: "The session repository factory pulls its store from a ModuleRef",
      file: "core-session.module.ts",
      source: [
        "export const sessionRepositoryProvider = {",
        "  provide: SESSION_REPOSITORY,",
        "  useFactory: (container: ModuleRef) => new SessionRepository(container.get(SessionStore)),",
        "  inject: [ModuleRef],",
        "};",
      ].join("\n"),
      problems: quotes("container.get"),
    },
    {
      title: "The sessions factory awaits a store resolved by its container",
      file: "core-session.module.ts",
      source:
        "export const sessionsProvider = { provide: SESSIONS, useFactory: async (container: ModuleRef) => container.resolve(SessionStore) };",
      problems: quotes("container.resolve"),
    },
    {
      title: "A JavaScript worktree module lists ModuleRef second in inject",
      file: "core-worktree.module.js",
      source: [
        "module.exports = {",
        "  provide: WORKTREES,",
        "  useFactory: (settings, container) => container.get(settings.store),",
        "  inject: [WorktreeSettings, ModuleRef],",
        "};",
      ].join("\n"),
      problems: quotes("container.get"),
    },
    {
      title: "A JavaScript worktree factory names its argument moduleRef",
      file: "core-worktree.module.js",
      source: [
        "module.exports = {",
        "  provide: WORKTREES,",
        "  useFactory: (moduleRef) => moduleRef.get(WorktreeStore),",
        "  inject: [CONTAINER_TOKEN],",
        "};",
      ].join("\n"),
      problems: quotes("moduleRef.get"),
    },
    {
      title: "The steps factory resolves each step inside a map callback",
      file: "core-flow.module.ts",
      source: [
        "export const stepsProvider = {",
        "  provide: FLOW_STEPS,",
        "  useFactory(moduleRef: ModuleRef) {",
        "    return STEP_KINDS.map((kind) => moduleRef.get(kind));",
        "  },",
        "};",
      ].join("\n"),
      problems: quotes("moduleRef.get"),
    },
    {
      title:
        "The comment factory types its container as core.ModuleRef next to a defaulted retry count",
      file: "core-comment.module.ts",
      source:
        "export const commentProvider = { 'useFactory': function (ref: core.ModuleRef, retries = 1) { return ref.get(CommentStore); } };",
      problems: quotes("ref.get"),
    },
  ],
});
