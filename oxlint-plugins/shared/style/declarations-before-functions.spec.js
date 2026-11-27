import { suite } from "../../kit/cases.js";
import { declarationsBeforeFunctions } from "./declarations-before-functions.js";

const lines = (...parts) => parts.join("\n");

function reportsBelow(label, name, opener) {
  const declaration = name === null ? label : `${label} \`${name}\``;
  return {
    says: new RegExp(
      `${declaration}.*\`${opener}\`.*move it above \`${opener}\``,
      "s",
    ),
  };
}

suite(declarationsBeforeFunctions, {
  accepts: [
    {
      title:
        "a session list with every kind of declaration above its components",
      file: "apps/web/src/features/sessions/session-list.tsx",
      source: lines(
        'import { z } from "zod";',
        'import { cva } from "class-variance-authority";',
        'import { createContext } from "react";',
        "export type SessionId = string;",
        "interface SessionRowProps { id: SessionId }",
        "enum SessionState { Live, Parked }",
        "declare const relayOrigin: string;",
        "declare global { interface Window { verdiktRelay: unknown } }",
        "const visibleSessions = 40;",
        "let reconnects = 0;",
        "const sessionSchema = z.object({ agent: z.string() });",
        'const rowVariants = cva("session-row", { variants: {} });',
        "const SessionContext = createContext<SessionRowProps | null>(null);",
        "export function SessionRow(props: SessionRowProps) { return <li>{props.id}</li>; }",
        "export const SessionList = () => <ul><SessionRow id={String(visibleSessions)} /></ul>;",
      ),
    },
    {
      title: "a task module made only of functions",
      file: "apps/web/src/features/tasks/lib/task-links.ts",
      source: lines(
        "export function describeTask(task: Task) { return task.title; }",
        "const taskUrl = (task: Task) => `/tasks/${task.id}`;",
        "const isBlocked = function (task: Task) { return task.blockedBy.length > 0; };",
      ),
    },
    {
      title: "a mention schema built from a helper declared above",
      file: "apps/web/src/features/comments/lib/mention-schema.ts",
      source: lines(
        'const agentHandle = () => z.string().startsWith("@");',
        "export const mentionSchema = z.object({ author: agentHandle(), target: agentHandle() });",
      ),
    },
    {
      title: "a worktree anchor handed to link factories",
      file: "apps/web/src/features/worktrees/components/worktree-link.tsx",
      source: lines(
        "function WorktreeAnchor(props: { href: string }) { return <a href={props.href} />; }",
        "export const WorktreeLink = createLink(WorktreeAnchor);",
        "export const trackedAnchor = withTelemetry(WorktreeAnchor);",
      ),
    },
    {
      title: "a glyph map rendering a component declared above",
      file: "apps/web/src/features/flows/components/status-glyphs.tsx",
      source: lines(
        "const SpinnerGlyph = () => <svg />;",
        "export const statusGlyphs = { running: <SpinnerGlyph />, failed: <Glyphs.Cross /> };",
      ),
    },
    {
      title: "a callback calling a helper while the module loads",
      file: "apps/web/src/features/artefacts/lib/artefact-labels.ts",
      source: lines(
        "function toArtefactLabel(name: string) { return name.replace('.log', ''); }",
        "export const artefactLabels = artefactNames.map((name) => toArtefactLabel(name));",
      ),
    },
    {
      title: "a chain of schemas and types derived from a flow step helper",
      file: "apps/web/src/features/flows/lib/flow-step.ts",
      source: lines(
        "const flowStepId = () => z.string().uuid();",
        "const flowStepSchema = z.object({ id: flowStepId(), after: flowStepId() });",
        "const draftStepSchema = flowStepSchema.partial();",
        "export type FlowStep = z.infer<typeof flowStepSchema>;",
        "export type DraftFlowStep = z.infer<typeof draftStepSchema>;",
      ),
    },
    {
      title: "review lanes whose values come from a function above",
      file: "apps/web/src/features/reviews/lib/review-lanes.ts",
      source: lines(
        "function laneOffset(lane: number) { return lane * 100; }",
        "enum ReviewLane { Triage = laneOffset(1), Approval = laneOffset(2) }",
      ),
    },
    {
      title: "side-effect statements opening fresh runs",
      file: "apps/web/src/features/relay/lib/relay-region.ts",
      source: lines(
        "installRelayPolyfill();",
        "const relayRegion = 'eu';",
        "function relayHost() { return relayRegion; }",
        "if (import.meta.hot) { import.meta.hot.dispose(closeRelay); }",
        "const fallbackRegion = 'us';",
      ),
    },
    {
      title: "a spec whose describe call ends the run",
      file: "apps/web/src/features/worktrees/worktree-panel.spec.tsx",
      source: lines(
        "const fetchWorktrees = vi.fn();",
        'vi.mock("~/lib/host", () => ({ fetchWorktrees }));',
        "function renderPanel() { return fetchWorktrees(); }",
        'describe("worktree panel", () => { it("lists trees", () => { renderPanel(); }); });',
        "const branchFilter = { branch: 'main' };",
      ),
    },
    {
      title: "a file route exported below its page",
      file: "apps/web/src/routes/tasks/index.tsx",
      source: lines(
        "function TasksPage() { return <main />; }",
        'export const Route = createFileRoute("/tasks")({ component: TasksPage });',
      ),
    },
    {
      title: "a root route with a typed context below its layout",
      file: "apps/web/src/routes/__root.tsx",
      source: lines(
        "const ShellLayout = () => <Outlet />;",
        "export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: ShellLayout });",
      ),
    },
    {
      title: "a lazy route reached through a dotted factory",
      file: "src/routes/agents/settings.tsx",
      source: lines(
        "const AgentSettings = () => <form />;",
        'export const Route = router.createLazyFileRoute("/agents/settings")({ pendingMs: 200 });',
      ),
    },
    {
      title: "export lists and star exports after a function",
      file: "apps/web/src/lib/durations.ts",
      source: lines(
        "export function formatDuration(ms: number) { return `${ms}ms`; }",
        "export { formatDuration as duration };",
        'export * from "~/lib/clock";',
        'export { parseDuration } from "~/lib/parse-duration";',
      ),
    },
    {
      title: "overload signatures ahead of their implementation",
      file: "apps/web/src/features/worktrees/lib/resolve-target.ts",
      source: lines(
        "export function resolveTarget(target: string): Worktree;",
        "export function resolveTarget(target: number): Worktree;",
        "export function resolveTarget(target: Worktree): Worktree;",
        "export function resolveTarget(target: unknown) { return target as Worktree; }",
      ),
    },
    {
      title: "invoked callbacks and an immediately called arrow",
      file: "apps/web/src/features/agents/lib/warmup.ts",
      source: lines(
        "const runNow = (job: () => void) => job();",
        "const warmup = runNow(() => { primeAgentCache(); });",
        "function primeAgentCache() { return 1; }",
        "export const cacheReady = (() => primeAgentCache())();",
      ),
    },
    {
      title: "a default-exported page declaration acting as a boundary",
      file: "apps/web/src/features/inbox/inbox-page.tsx",
      source: lines(
        "export default function InboxPage() { return <div />; }",
        "const inboxPageSize = 25;",
      ),
    },
    {
      title: "a destructuring that reads a value accepted earlier",
      file: "apps/web/src/features/comments/lib/thread-defaults.ts",
      source: lines(
        "function readDefaults() { return { depth: 3 }; }",
        "const threadDefaults = { depth: readDefaults() };",
        "const { depth } = threadDefaults;",
      ),
    },
    {
      title: "type assertions around a load-time call",
      file: "apps/web/src/features/tasks/lib/slugs.ts",
      source: lines(
        "const asSlug = (title: string) => title.toLowerCase();",
        "export const defaultSlug = asSlug('Untitled task') as Lowercase<string>;",
        "export const slugParts = Object.keys(defaultSlug satisfies string);",
      ),
    },
  ],
  rejects: [
    {
      title: "a tuple type between two session functions",
      file: "apps/web/src/features/sessions/lib/pairing.ts",
      source: lines(
        "export function openSession() { return 1; }",
        "type SessionPair = [string, string];",
        "export function pairSessions(): SessionPair { return ['a', 'b']; }",
      ),
      problems: [
        {
          ...reportsBelow("type", "SessionPair", "openSession"),
          line: 2,
          column: 1,
        },
      ],
    },
    {
      title: "props declared under the badge that takes them",
      file: "apps/web/src/features/agents/components/agent-badge.tsx",
      source: lines(
        "export function AgentBadge(props: AgentBadgeProps) { return <span>{props.name}</span>; }",
        "export interface AgentBadgeProps { name: string }",
      ),
      problems: [
        {
          ...reportsBelow("interface", "AgentBadgeProps", "AgentBadge"),
          line: 2,
          column: 1,
        },
      ],
    },
    {
      title: "a phase enum under a function",
      file: "apps/web/src/features/flows/lib/phases.ts",
      source: lines(
        "function nextPhase() { return 1; }",
        "enum FlowPhase { Plan, Run }",
      ),
      problems: [reportsBelow("enum", "FlowPhase", "nextPhase")],
    },
    {
      title: "a global augmentation and an ambient constant under a function",
      file: "apps/web/src/features/relay/lib/boot.ts",
      source: lines(
        "function bootRelay() { return 1; }",
        "declare global { interface Window { relayReady: boolean } }",
        "declare const relayBuild: string;",
      ),
      problems: [
        reportsBelow("declare block", "global", "bootRelay"),
        reportsBelow("const", "relayBuild", "bootRelay"),
      ],
    },
    {
      title: "branch data and a counter under an arrow",
      file: "apps/web/src/features/worktrees/lib/branches.ts",
      source: lines(
        "const toBranchName = (taskId: string) => `task/${taskId}`;",
        "export const protectedBranches = ['main', 'release'];",
        "let checkoutCount = 0;",
      ),
      problems: [
        reportsBelow("const", "protectedBranches", "toBranchName"),
        reportsBelow("let", "checkoutCount", "toBranchName"),
      ],
    },
    {
      title: "a threshold under a function expression",
      file: "apps/web/src/features/reviews/lib/score.ts",
      source: lines(
        "const scoreReview = function (review: Review) { return review.votes; };",
        "const passingScore = 3;",
      ),
      problems: [reportsBelow("const", "passingScore", "scoreReview")],
    },
    {
      title: "schema, variants and context under a composer component",
      file: "apps/web/src/features/comments/components/comment-composer.tsx",
      source: lines(
        "export const CommentComposer = () => <form />;",
        "const composerSchema = z.object({ body: z.string() });",
        'const composerVariants = cva("composer");',
        "const ComposerContext = createContext(null);",
      ),
      problems: [
        reportsBelow("const", "composerSchema", "CommentComposer"),
        reportsBelow("const", "composerVariants", "CommentComposer"),
        reportsBelow("const", "ComposerContext", "CommentComposer"),
      ],
    },
    {
      title: "props under a lazily chosen viewer and its memo",
      file: "apps/web/src/features/artefacts/components/diff-slot.tsx",
      source: lines(
        'const DiffViewer = offline ? lazy(() => import("~/features/artefacts/diff-viewer")) : () => null;',
        "const MemoDiffViewer = memo(DiffViewer);",
        "interface DiffViewerProps { patch: string }",
      ),
      problems: [reportsBelow("interface", "DiffViewerProps", "DiffViewer")],
    },
    {
      title: "handlers that only call the function later",
      file: "apps/web/src/features/sessions/lib/session-handlers.ts",
      source: lines(
        "function logActivity(kind: string) { return kind; }",
        "export const sessionHandlers = { onResume: () => logActivity('resume') };",
      ),
      problems: [reportsBelow("const", "sessionHandlers", "logActivity")],
    },
    {
      title: "a type built from typeof a function",
      file: "apps/web/src/features/agents/lib/load-agent.ts",
      source: lines(
        "function loadAgent() { return { id: 'claude' }; }",
        "type LoadedAgent = ReturnType<typeof loadAgent>;",
      ),
      problems: [reportsBelow("type", "LoadedAgent", "loadAgent")],
    },
    {
      title: "spec data placed after the mount helper",
      file: "apps/web/src/features/worktrees/worktree-list.spec.tsx",
      source: lines(
        'vi.mock("~/lib/worktree-host");',
        "function mountWorktreeList() { return 1; }",
        "const branches = ['main', 'feat/flows'];",
      ),
      problems: [reportsBelow("const", "branches", "mountWorktreeList")],
    },
    {
      title: "a route export outside the routes folder",
      file: "apps/web/src/features/tasks/components/task-detail.tsx",
      source: lines(
        "function TaskDetail() { return null; }",
        'export const Route = createFileRoute("/tasks/$taskId")({});',
      ),
      problems: [
        { ...reportsBelow("const", "Route", "TaskDetail"), line: 2, column: 1 },
      ],
    },
    {
      title: "plain tab data under a route page",
      file: "apps/web/src/routes/inbox.tsx",
      source: lines(
        "function Inbox() { return null; }",
        "const inboxTabs = { open: '/inbox/open' };",
      ),
      problems: [reportsBelow("const", "inboxTabs", "Inbox")],
    },
    {
      title: "a reason type under an error class",
      file: "apps/web/src/features/worktrees/lib/worktree-errors.ts",
      source: lines(
        "export class WorktreeLockedError extends Error {}",
        "type LockReason = 'busy' | 'stale';",
      ),
      problems: [reportsBelow("type", "LockReason", "WorktreeLockedError")],
    },
    {
      title:
        "ambient declarations, a namespace and a destructuring under a function",
      file: "apps/web/src/features/host/lib/connect.ts",
      source: lines(
        "function connectHost() { return 1; }",
        "declare function legacyBridge(): void;",
        "declare class NativeShell {}",
        'declare module "virtual:agents" {}',
        "namespace AgentKinds { export const coder = 'coder'; }",
        "const { region, zone } = hostSettings;",
      ),
      problems: [
        reportsBelow("declare", "legacyBridge", "connectHost"),
        reportsBelow("declare", "NativeShell", "connectHost"),
        reportsBelow("declare block", null, "connectHost"),
        reportsBelow("declare block", "AgentKinds", "connectHost"),
        reportsBelow("const", null, "connectHost"),
      ],
    },
    {
      title: "a width under an anonymous memoised default export",
      file: "apps/web/src/features/sessions/components/side-panel.tsx",
      source: lines(
        "export default memo(() => null);",
        "const panelWidth = 320;",
      ),
      problems: [
        {
          says: /const `panelWidth`.*the earliest function.*move it above the earliest function/s,
        },
      ],
    },
    {
      title: "data derived from data that was itself reported",
      file: "apps/web/src/features/flows/lib/timeline.ts",
      source: lines(
        "const drawTimeline = () => 1;",
        "const timelineLanes = ['plan'];",
        "const allLanes = [...timelineLanes, 'review'];",
      ),
      problems: [
        reportsBelow("const", "timelineLanes", "drawTimeline"),
        reportsBelow("const", "allLanes", "drawTimeline"),
      ],
    },
    {
      title:
        "property keys, JSX attribute names and type positions are not load-time uses",
      file: "apps/web/src/features/flows/components/step-card.tsx",
      source: lines(
        "function renderStep() { return 1; }",
        "const stepLookup = { [renderStep.name]: 1, renderStep: 2 };",
        "const stepNode = <StepCard renderStep={1} />;",
        "const typedStep: ReturnType<typeof renderStep> = 3;",
      ),
      problems: [
        reportsBelow("const", "stepNode", "renderStep"),
        reportsBelow("const", "typedStep", "renderStep"),
      ],
    },
    {
      title: "an exported import alias does not open a fresh run",
      file: "apps/web/src/features/relay/lib/relay-channel.ts",
      source: lines(
        "function openRelay() { return 1; }",
        "export import RelayChannel = Transport.Channel;",
        "const relayTimeoutMs = 2000;",
      ),
      problems: [
        {
          ...reportsBelow("const", "relayTimeoutMs", "openRelay"),
          line: 3,
          column: 1,
        },
      ],
    },
  ],
});
