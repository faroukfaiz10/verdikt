import { suite } from "../../kit/cases.js";
import { noMoreThanTwoPositionalParams as rule } from "./no-more-than-two-positional-params.js";

const takes = (count) => [
  { says: new RegExp(`takes ${count} positional parameters`) },
];

suite(rule, {
  accepts: [
    {
      title: "Ranking a task against an agent needs only two arguments",
      file: "task-priority.ts",
      source:
        "export function rankTask(task: Task, agent: Agent) { return task.weight * agent.load; }",
    },
    {
      title:
        "The worktree path builder receives its root, branch and slug as one object",
      file: "worktree-path.ts",
      source:
        "export const worktreePath = ({ root, branch, slug }: WorktreeSpot) => join(root, branch, slug);",
    },
    {
      title: "The session service gets three collaborators injected by Nest",
      file: "session.service.ts",
      source: [
        "@Injectable()",
        "export class SessionService {",
        "  constructor(",
        "    private readonly sessions: SessionStore,",
        "    private readonly agents: AgentRegistry,",
        "    private readonly clock: Clock,",
        "  ) {}",
        "}",
      ].join("\n"),
    },
    {
      title:
        "Every argument of the comment route is filled by a Nest decorator",
      file: "comment.controller.ts",
      source: [
        "@Controller('comments')",
        "export class CommentController {",
        "  @Patch(':id')",
        "  edit(@Param('id') id: string, @Query('silent') silent: string, @Body() patch: CommentPatch) {",
        "    return this.comments.edit({ id, silent, patch });",
        "  }",
        "}",
      ].join("\n"),
    },
    {
      title:
        "Only the final argument of the session gateway handler carries a decorator",
      file: "session.gateway.ts",
      source: [
        "class SessionGateway {",
        "  relay(client: Socket, channel: string, @MessageBody() event: SessionEvent) {",
        "    return event;",
        "  }",
        "}",
      ].join("\n"),
    },
    {
      title: "The flow clock measures elapsed time from a start and an end",
      file: "flow-clock.ts",
      source:
        "class FlowClock { elapsed(start: number, end: number) { return end - start; } }",
    },
    {
      title: "The agent module builds its provider from three injected values",
      file: "core-agent.module.ts",
      source: [
        "@Module({",
        "  providers: [",
        "    {",
        "      provide: AGENT_RUNNER_PORT,",
        "      useFactory: (sessions: SessionStore, worktrees: WorktreeStore, clock: Clock) =>",
        "        new AgentRunnerAdapter({ sessions, worktrees, clock }),",
        "      inject: [SessionStore, WorktreeStore, Clock],",
        "    },",
        "  ],",
        "})",
        "export class CoreAgentModule {}",
      ].join("\n"),
    },
    {
      title: "The artefact module spells its factory in method shorthand",
      file: "core-artefact.module.ts",
      source: [
        "export const artefactProvider = {",
        "  provide: ARTEFACT_STORE_PORT,",
        "  useFactory(bucket: Bucket, codec: Codec, ttl: number) {",
        "    return new ArtefactStoreAdapter({ bucket, codec, ttl });",
        "  },",
        "};",
      ].join("\n"),
    },
    {
      title: "The flow module quotes the useFactory key of its provider",
      file: "core-flow.module.ts",
      source:
        "export const flowProvider = { 'useFactory': (steps, edges, start) => plan(steps, edges, start) };",
    },
    {
      title: "A declared checkout signature has no body to lint",
      file: "worktree.d.ts",
      source:
        "export declare function checkout(task: Task, branch: string, base: string): void;",
    },
    {
      title: "An agent step leaves run abstract",
      file: "agent-step.ts",
      source:
        "abstract class AgentStep { abstract run(task: Task, session: Session, budget: number): void; }",
    },
    {
      title: "The comment sink contract lists push with three arguments",
      file: "comment-sink.ts",
      source:
        "interface CommentSink { push(task: Task, author: string, body: string): void; }",
    },
    {
      title: "A flow hook is only described as a type",
      file: "flow-hook.ts",
      source:
        "type FlowHook = (flow: Flow, step: Step, session: Session) => void;",
    },
  ],
  rejects: [
    {
      title: "Checking whether a task falls in a window takes three arguments",
      file: "task-window.ts",
      source:
        "export function withinWindow(task: Task, from: Date, to: Date) { return task.due >= from && task.due <= to; }",
      problems: takes(3),
    },
    {
      title: "Building a session row from four loose values",
      file: "session-row.ts",
      source:
        "export const sessionRow = (id, agent, task, status) => [id, agent, task, status];",
      problems: takes(4),
    },
    {
      title: "The worktree service spreads its inputs over three arguments",
      file: "worktree.service.ts",
      source: [
        "@Injectable()",
        "export class WorktreeService {",
        "  attach(task: Task, agent: Agent, branch: string) {",
        "    return this.worktrees.attach(task, agent, branch);",
        "  }",
        "}",
      ].join("\n"),
      problems: takes(3),
    },
    {
      title:
        "Labelling a comment through an anonymous function with three arguments",
      file: "comment-label.ts",
      source:
        "export const commentLabel = function (author, task, at) { return `${author} on ${task} at ${at}`; };",
      problems: [{ says: /takes 3 positional parameters.*options object/s }],
    },
    {
      title: "An artefact is built by a pre-class constructor function",
      file: "artefact.js",
      source:
        "const Artefact = function (name, size, kind) { this.name = name; this.size = size; this.kind = kind; };",
      problems: takes(3),
    },
    {
      title: "A session providers file has a factory taking three values",
      file: "session.providers.ts",
      source: [
        "export const sessionProvider = {",
        "  provide: SESSION_STORE_PORT,",
        "  useFactory: (pool: Pool, codec: Codec, prefix: string) => new SessionStoreAdapter({ pool, codec, prefix }),",
        "  inject: [Pool, Codec, SESSION_PREFIX],",
        "};",
      ].join("\n"),
      problems: takes(3),
    },
    {
      title: "The session module also hosts a store builder that is no factory",
      file: "core-session.module.ts",
      source: [
        "const buildStore = (pool: Pool, codec: Codec, prefix: string) => new SessionStoreAdapter({ pool, codec, prefix });",
        "@Module({ providers: [{ provide: SESSION_STORE_PORT, useFactory: () => buildStore(a, b, c) }] })",
        "export class CoreSessionModule {}",
      ].join("\n"),
      problems: takes(3),
    },
    {
      title: "The reducer inside the flow factory takes three arguments",
      file: "core-flow.module.ts",
      source: [
        "@Module({",
        "  providers: [",
        "    {",
        "      provide: FLOW_STEPS,",
        "      useFactory: (flows: Flow[]) => flows.reduce((steps, flow, index) => steps.concat([flow, index]), []),",
        "      inject: [FLOWS],",
        "    },",
        "  ],",
        "})",
        "export class CoreFlowModule {}",
      ].join("\n"),
      problems: takes(3),
    },
    {
      title: "The task module hides its factory key behind a computed name",
      file: "core-task.module.ts",
      source: "const provider = { [factoryKey]: (task, agent, flow) => task };",
      problems: takes(3),
    },
    {
      title:
        "Spawning and briefing an agent with destructured, rest and defaulted arguments",
      file: "agent-args.ts",
      source:
        "export function spawn(agent, ...flags) {} export function brief({ task }, [session], retries = 1) {}",
      problems: takes(3),
    },
  ],
});
