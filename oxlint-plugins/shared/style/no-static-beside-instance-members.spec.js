import { suite } from "../../kit/cases.js";
import { noStaticBesideInstanceMembers } from "./no-static-beside-instance-members.js";

const lines = (...parts) => parts.join("\n");
const reportsStatic = (member, owner) => ({
  says: new RegExp(
    `\`${member}\`.*\`${owner}\`.*already has instance members`,
    "s",
  ),
});

suite(noStaticBesideInstanceMembers, {
  accepts: [
    {
      title: "an abstract entity base in the shared libs",
      file: "packages/core/src/libs/ddd/entity.base.ts",
      source: lines(
        "export abstract class Entity<Props> {",
        "  static isEntity(candidate: unknown) { return candidate instanceof Entity; }",
        "  static haveSameId(left: Entity<unknown>, right: Entity<unknown>) { return left.id === right.id; }",
        "  constructor(protected readonly props: Props) {}",
        "  abstract get id(): string;",
        "}",
      ),
    },
    {
      title: "a static-only guard in the shared libs",
      file: "packages/core/src/libs/guard.ts",
      source: lines(
        "export class Guard {",
        "  static isBlank(text: string) { return text.trim() === ''; }",
        "  static isPositive(count: number) { return count > 0; }",
        "}",
      ),
    },
    {
      title: "a mixed class anywhere under the shared libs",
      file: "packages/core/src/libs/events/event-bus.ts",
      source: lines(
        "export class EventBus {",
        "  static create() { return new EventBus(); }",
        "  publish(event: string) { return event; }",
        "}",
      ),
    },
    {
      title: "a session entity with a public factory",
      file: "packages/core/src/modules/sessions/domain/session.entity.ts",
      source: lines(
        "export class SessionEntity extends Entity<SessionProps> {",
        "  static open(props: SessionProps) { return new SessionEntity(props); }",
        "  get agentId() { return this.props.agentId; }",
        "}",
      ),
    },
    {
      title: "a task aggregate with a private static helper",
      file: "packages/core/src/modules/tasks/domain/task.aggregate.ts",
      source: lines(
        "export class TaskAggregate extends Entity<TaskProps> {",
        "  private static countOpen(steps: TaskStep[]) { return steps.filter((step) => !step.done).length; }",
        "  remaining() { return TaskAggregate.countOpen(this.props.steps); }",
        "}",
      ),
    },
    {
      title: "a branch name value object with a parser",
      file: "packages/core/src/modules/worktrees/domain/branch-name.vo.ts",
      source: lines(
        "export class BranchNameVO extends ValueObject<BranchNameProps> {",
        "  static parse(raw: string) { return new BranchNameVO({ value: raw.trim() }); }",
        "  toString() { return this.props.value; }",
        "}",
      ),
    },
    {
      title: "an exception carrying a static code",
      file: "packages/core/src/modules/sessions/domain/session.errors.ts",
      source: lines(
        "export class SessionClosedException extends ExceptionBase {",
        "  static readonly code = 'SESSION.CLOSED';",
        "  constructor() { super('closed'); }",
        "}",
      ),
    },
    {
      title: "an error extending another error from elsewhere",
      file: "packages/core/src/modules/flows/domain/flow-stalled.error.ts",
      source: lines(
        "import { FlowError } from '~/modules/flows/domain/flow.error';",
        "export class FlowStalledError extends FlowError {",
        "  static readonly code = 'FLOW.STALLED';",
        "  reason() { return FlowStalledError.code; }",
        "}",
      ),
    },
    {
      title: "a global Nest module with a forRoot factory",
      file: "packages/core/src/modules/artefacts/artefacts.module.ts",
      source: lines(
        "@Global()",
        "@Module({})",
        "export class ArtefactsModule {",
        "  static forRoot(bucket: string) { return { module: ArtefactsModule, bucket }; }",
        "  constructor(private readonly bucket: string) {}",
        "}",
      ),
    },
    {
      title: "a React error boundary around the transcript",
      file: "apps/web/src/features/sessions/transcript-boundary.tsx",
      source: lines(
        "export class TranscriptBoundary extends React.Component<BoundaryProps, BoundaryState> {",
        "  static getDerivedStateFromError() { return { broken: true }; }",
        "  render() { return null; }",
        "}",
      ),
    },
    {
      title: "an injectable service with only instance members",
      file: "packages/core/src/modules/agents/application/agent-pool.service.ts",
      source: lines(
        "@Injectable()",
        "export class AgentPoolService {",
        "  private readonly maxAgents = 4;",
        "  capacity() { return this.maxAgents; }",
        "}",
      ),
    },
    {
      title: "a static-only class of comment limits",
      file: "packages/core/src/modules/comments/comment-limits.ts",
      source: lines(
        "export class CommentLimits {",
        "  static readonly maxLength = 4000;",
        "  static fits(body: string) { return body.length <= CommentLimits.maxLength; }",
        "}",
      ),
    },
    {
      title: "a static-only class with a private constant",
      file: "packages/core/src/modules/worktrees/worktree-paths.ts",
      source: lines(
        "export class WorktreePaths {",
        "  private static readonly root = '/var/verdikt/worktrees';",
        "  static forTask(taskId: string) { return `${WorktreePaths.root}/${taskId}`; }",
        "}",
      ),
    },
    {
      title: "a static-only class expression",
      file: "packages/core/src/modules/flows/flow-states.ts",
      source: lines(
        "export const FlowStates = class {",
        "  static readonly idle = 'idle';",
        "  static isTerminal(state: string) { return state === 'done'; }",
        "};",
      ),
    },
    {
      title: "abstract signatures and a static block are not instance members",
      file: "packages/core/src/modules/agents/agent-port.ts",
      source: lines(
        "export abstract class AgentPort {",
        "  static readonly token = Symbol('agent-port');",
        "  abstract dispatch(taskId: string): void;",
        "  static { AgentPort.registered = true; }",
        "}",
      ),
    },
    {
      title: "a static auto-accessor beside an instance field",
      file: "packages/core/src/modules/sessions/session-counter.ts",
      source: lines(
        "export class SessionCounter {",
        "  static accessor total = 0;",
        "  opened = 0;",
        "}",
      ),
    },
  ],
  rejects: [
    {
      title: "a service with a private static helper",
      file: "packages/core/src/modules/tasks/application/task-scheduler.service.ts",
      source: lines(
        "@Injectable()",
        "export class TaskSchedulerService {",
        "  private static toMinutes(seconds: number) { return Math.ceil(seconds / 60); }",
        "  estimate(task: { seconds: number }) { return TaskSchedulerService.toMinutes(task.seconds); }",
        "}",
      ),
      problems: [
        {
          ...reportsStatic("toMinutes", "TaskSchedulerService"),
          line: 3,
          column: 3,
        },
      ],
    },
    {
      title: "a repository with two static constants",
      file: "packages/core/src/modules/sessions/infrastructure/session.repository.ts",
      source: lines(
        "@Injectable()",
        "export class SessionRepository {",
        "  private static readonly table = 'sessions';",
        "  private static readonly batch = 50;",
        "  load() { return [SessionRepository.table, SessionRepository.batch]; }",
        "}",
      ),
      problems: [
        reportsStatic("table", "SessionRepository"),
        reportsStatic("batch", "SessionRepository"),
      ],
    },
    {
      title: "a mapper with a constructor and a static conversion",
      file: "packages/core/src/modules/artefacts/infrastructure/artefact.mapper.ts",
      source: lines(
        "export class ArtefactMapper {",
        "  constructor(private readonly storageUrl: string) {}",
        "  static toResponse(artefact: { id: string }) { return { id: artefact.id }; }",
        "}",
      ),
      problems: [reportsStatic("toResponse", "ArtefactMapper")],
    },
    {
      title: "a controller with a static parsing helper",
      file: "packages/core/src/modules/comments/comments.controller.ts",
      source: lines(
        "@Controller('comments')",
        "export class CommentsController {",
        "  private static readCursor(raw: string) { return Number(raw); }",
        "  @Get()",
        "  list(@Query('cursor') cursor: string) { return CommentsController.readCursor(cursor); }",
        "}",
      ),
      problems: [reportsStatic("readCursor", "CommentsController")],
    },
    {
      title: "an anonymous class expression mixing both kinds",
      file: "packages/core/src/modules/agents/agent-clock.ts",
      source: lines(
        "export const AgentClock = class {",
        "  static now() { return Date.now(); }",
        "  elapsed(since: number) { return Date.now() - since; }",
        "};",
      ),
      problems: [
        { says: /`now`.*this anonymous class.*already has instance members/s },
      ],
    },
    {
      title: "every kind of static key on a tracker",
      file: "packages/core/src/modules/flows/flow-tracker.ts",
      source: lines(
        "export class FlowTracker {",
        "  static #runs = 0;",
        "  static 'phase' = 'idle';",
        "  static 3 = 'three';",
        "  static [Symbol.iterator]() { return [][Symbol.iterator](); }",
        "  static get lastRun() { return 1; }",
        "  record() { return 1; }",
        "}",
      ),
      problems: [
        { says: /`#runs`.*FlowTracker/s },
        { says: /`phase`.*FlowTracker/s },
        { says: /`3`.*FlowTracker/s },
        { says: /A computed static member.*FlowTracker/s },
        { says: /`lastRun`.*FlowTracker/s },
      ],
    },
    {
      title:
        "a namespaced Module decorator and a mixin superclass do not exempt",
      file: "packages/core/src/modules/worktrees/worktree-sync.module.ts",
      source: lines(
        "@nest.Module({})",
        "export class WorktreeSyncModule extends withRetries(SyncBase) {",
        "  static build() { return new WorktreeSyncModule(); }",
        "  interval = 30;",
        "}",
      ),
      problems: [reportsStatic("build", "WorktreeSyncModule")],
    },
    {
      title: "a class nested inside a function with an auto-accessor",
      file: "packages/core/src/modules/sessions/session-factory.ts",
      source: lines(
        "export function defineSessionKind() {",
        "  class SessionKind {",
        "    static spawn() { return new SessionKind(); }",
        "    accessor label = 'replay';",
        "  }",
        "  return SessionKind;",
        "}",
      ),
      problems: [reportsStatic("spawn", "SessionKind")],
    },
    {
      title: "a Windows path outside the shared libs",
      file: "packages\\core\\src\\modules\\comments\\mention-parser.ts",
      source: lines(
        "export class MentionParser {",
        "  static strip(body: string) { return body.trim(); }",
        "  get prefix() { return '@'; }",
        "}",
      ),
      problems: [reportsStatic("strip", "MentionParser")],
    },
  ],
});
