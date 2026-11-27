import { suite } from "../../kit/cases.js";
import { moduleExportsServiceOnly as rule } from "./module-exports-service-only.js";

const file = "core-workspace.module.ts";
const notOwned = (name) => [
  { says: new RegExp(`\\b${name}\\b.*not the service this module owns`, "s") },
];
const notPlain = { says: /not a plain class name/ };

suite(rule, {
  accepts: [
    {
      title: "CoreTaskModule shares TaskService with the rest of the app",
      file,
      source:
        "@Module({ providers: [TaskService], exports: [TaskService] })\nexport class CoreTaskModule {}",
    },
    {
      title: "CoreSessionModule shares its service under the full Core name",
      file,
      source:
        "@Module({ providers: [CoreSessionService], exports: [CoreSessionService] })\nexport class CoreSessionModule {}",
    },
    {
      title: "The review agent module shares nothing but ReviewAgentService",
      file,
      source:
        "@Module({ providers: [ReviewAgentService], exports: [ReviewAgentService] })\nexport class ReviewAgentModule {}",
    },
    {
      title: "The worktree module also shares its lock middleware",
      file,
      source:
        "@Module({ providers: [WorktreeService], exports: [WorktreeService, WorktreeLockMiddleware] })\nexport class CoreWorktreeModule {}",
    },
    {
      title: "The flow module forwards the tracing module it pulls in",
      file,
      source:
        "@Module({ imports: [TracingModule], providers: [FlowService], exports: [FlowService, TracingModule] })\nexport class CoreFlowModule {}",
    },
    {
      title: "The job queue's forRoot hands out only JobQueueService",
      file,
      source: [
        "@Global()",
        "@Module({})",
        "export class CoreArtefactStoreModule {",
        "  static forRoot(options: StoreOptions): DynamicModule {",
        "    return {",
        "      module: CoreArtefactStoreModule,",
        "      providers: [ArtefactStoreService, { provide: STORE_OPTIONS, useValue: options }],",
        "      exports: [ArtefactStoreService],",
        "    };",
        "  }",
        "}",
      ].join("\n"),
    },
    {
      title: "The comment module defers its own service through forwardRef",
      file,
      source:
        "@Module({ providers: [CommentService], exports: [forwardRef(() => CommentService)] })\nexport class CoreCommentModule {}",
    },
    {
      title: "The root app module only pulls other modules in",
      file,
      source:
        "@Module({ imports: [CoreTaskModule, CoreSessionModule] })\nexport class AppModule {}",
    },
    {
      title: "Stray commas leave gaps in the comment module's exports",
      file,
      source:
        "@Module({ exports: [CommentService, , ] })\nexport class CoreCommentModule {}",
    },
    {
      title: "The comment module's exports come from a shorthand property",
      file,
      source: "@Module({ exports })\nexport class CoreCommentModule {}",
    },
    {
      title: "The comment module's exports come from a shared variable",
      file,
      source: "@Module({ exports: shared })\nexport class CoreCommentModule {}",
    },
    {
      title: "The comment module is decorated with no metadata",
      file,
      source: "@Module()\nexport class CoreCommentModule {}",
    },
    {
      title: "A feature decorator, not Module, lists a mapper in exports",
      file,
      source:
        "@Feature({ exports: [CommentMapper] })\nexport class CoreCommentModule {}",
    },
    {
      title: "A wiring object gets its module from a function call",
      file,
      source: "const wiring = { module: loadFlows(), exports: [FlowMapper] };",
    },
    {
      title: "A wiring object points at a class that is not a module",
      file,
      source:
        "const wiring = { module: CoreFlowThing, exports: [FlowMapper] };",
    },
    {
      title: "A module called just CoreModule shares CoreService",
      file,
      source: "@Module({ exports: [CoreService] })\nexport class CoreModule {}",
    },
  ],
  rejects: [
    {
      title: "The agent module leaks its mapper beside its service",
      file,
      source:
        "@Module({ providers: [AgentService, AgentMapper], exports: [AgentService, AgentMapper] })\nexport class CoreAgentModule {}",
      problems: notOwned("AgentMapper"),
    },
    {
      title: "The artefact module leaks its bucket token",
      file,
      source:
        "@Module({ providers: [ArtefactService], exports: [ArtefactService, ARTEFACT_BUCKET] })\nexport class CoreArtefactModule {}",
      problems: notOwned("ARTEFACT_BUCKET"),
    },
    {
      title: "The session module also shares its replay service",
      file,
      source:
        "@Module({ providers: [SessionService, SessionReplayService], exports: [SessionService, SessionReplayService] })\nexport class CoreSessionModule {}",
      problems: [
        {
          says: /CoreSessionModule.*SessionReplayService.*CoreSessionService or SessionService/s,
        },
      ],
    },
    {
      title: "The worktree module shares only an audit service",
      file,
      source:
        "@Module({ providers: [AuditService], exports: [AuditService] })\nexport class CoreWorktreeModule {}",
      problems: notOwned("AuditService"),
    },
    {
      title: "The flow runner's forRoot hands out its port token",
      file,
      source: [
        "@Module({})",
        "export class CoreFlowRunnerModule {",
        "  static register(): DynamicModule {",
        "    return { module: CoreFlowRunnerModule, providers: [], exports: [FLOW_RUNNER_PORT] };",
        "  }",
        "}",
      ].join("\n"),
      problems: [{ says: /CoreFlowRunnerModule.*FLOW_RUNNER_PORT/s }],
    },
    {
      title:
        "The planner agent module leaks two collaborators beside a forwarded module",
      file,
      source:
        "@Module({ imports: [ScoringModule], exports: [PlannerFactoryService, ScoringModule, TranscriptCache] })\nexport class PlannerAgentModule {}",
      problems: 2,
    },
    {
      title: "The comment module shares a service reached through a namespace",
      file,
      source:
        "@Module({ exports: [comments.CommentService] })\nexport class CoreCommentModule {}",
      problems: [{ says: /CoreCommentModule.*not a plain class name/s }],
    },
    {
      title: "A lint fixture task module shares CoreTaskService",
      file,
      source:
        "@Module({ exports: [CoreTaskService] })\nexport class CoreLintTaskModule {}",
      problems: notOwned("CoreTaskService"),
    },
    {
      title: "The comment module defers its mapper through forwardRef",
      file,
      source:
        "@Module({ exports: [forwardRef(() => CommentMapper)] })\nexport class CoreCommentModule {}",
      problems: notOwned("CommentMapper"),
    },
    {
      title:
        "The comment module lists a string, a spread, an object, a call and a block forwardRef",
      file,
      source:
        "@Module({ exports: ['CommentService', ...more, { provide: X }, build(), forwardRef(() => { return CommentService; })] })\nexport class CoreCommentModule {}",
      problems: [notPlain, notPlain, notPlain, notPlain, notPlain],
    },
    {
      title: "A Module-decorated class called Plain shares a stranger",
      file,
      source:
        "@Module({ exports: [CommentService] })\nexport class CoreCommentModule {}\n@Module({ exports: [Other] })\nexport class Plain {}",
      problems: [{ says: /Plain.*Other.*PlainService/s }],
    },
  ],
});
