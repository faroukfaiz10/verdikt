import type { SeededStatus, SeedTaskInput } from "./seed-tasks.js";

const TASK_TITLES: readonly string[] = [
  "Rate limiting on the public API",
  "Fix the double charge on billing webhooks",
  "Widget dark mode",
  "Migrate cron jobs to the queue",
  "Console i18n cleanup",
  "Getting started guide rewrite",
  "Retry policy for outbound webhooks",
  "Flaky checkout e2e on CI",
  "Postgres 17 upgrade plan",
  "Embed snippet loads twice on SPA pages",
  "API reference: pagination section",
  "Audit log export to CSV",
  "Keyboard navigation in the date picker",
  "Split the monolith's auth module",
  "Changelog for 4.2",
  "Slow dashboard query on large orgs",
  "Widget bundle size under 40 kB",
  "SSO with Okta: SCIM provisioning",
  "Self-hosting guide: S3 storage",
  "Remove the legacy v1 endpoints",
  "Tooltip clipping inside modals",
  "Idempotency keys for POST /payments",
  "Webhooks guide: signature check",
  "Memory leak in the event stream worker",
  "RTL layout for the widget",
  "Invoice PDF fonts on Linux",
  "Search ranking for help articles",
  "Feature flags for the new onboarding",
  "Widget focus trap breaks Safari",
  "Upgrade to Node 24 in CI",
  "Error codes reference page",
  "Timezone bug in recurring reports",
  "Theme tokens for partner branding",
  "Backfill missing customer country",
  "Contributing guide: local setup",
  "Cache headers for static assets",
  "Screen reader labels on the cart",
  "Batch endpoint for usage events",
  "Migration guide v3 to v4",
  "Deadlock on concurrent refunds",
  "Lazy-load the widget's emoji picker",
  "Rotate the signing keys",
  "FAQ: data retention",
  "N+1 queries on the orders page",
  "Widget analytics events schema",
  "Archive stale Stripe customers",
  "OpenAPI spec lint in CI",
  "Password reset token expiry",
  "Mobile Safari scroll jump in widget",
  "Read replicas for reporting",
  "Glossary for the API docs",
  "Dead-letter queue dashboard",
  "Widget loading skeletons",
  "Tax rounding on multi-currency carts",
  "Code samples in Python and Go",
  "Health check for the queue workers",
  "Color contrast in the widget footer",
  "GDPR delete across services",
  "Status page incident template",
  "Trim the Docker image",
];

const SESSION_TITLES: readonly string[] = [
  "Explore the current flow",
  "Write the plan",
  "Implement the first slice",
  "Fix failing tests",
  "Review the diff",
  "Benchmarks",
  "Address review comments",
  "Investigate the root cause",
];

const FIRST_TASK_SESSION_TITLES: readonly string[] = [
  "Implement the middleware",
  "Rate limit options",
  "Explore the current flow",
];

const PINNED_INDEXES: ReadonlySet<number> = new Set([0, 2, 9]);

const SESSION_STATUSES: ReadonlyMap<number, readonly SeededStatus[]> = new Map<
  number,
  readonly SeededStatus[]
>([
  [0, ["idle", "unread", "idle"]],
  [1, ["unread", "idle"]],
  [2, ["unread", "idle"]],
  [3, ["idle"]],
  [4, ["failed", "idle"]],
  [5, ["idle", "idle"]],
  [6, ["unread"]],
  [7, ["idle", "failed"]],
  [8, ["idle"]],
  [9, ["unread"]],
  [11, ["unread", "idle"]],
  [14, ["idle"]],
  [16, ["idle"]],
  [21, ["unread"]],
  [26, ["failed"]],
]);

const ARCHIVED_TASKS = [
  {
    title: "Rate card export",
    repoName: "platform",
    sessionCount: 2,
    documentCount: 4,
    ageInDays: 3,
  },
  {
    title: "Fix login redirect loop",
    repoName: "widget",
    sessionCount: 1,
    documentCount: 3,
    ageInDays: 7,
  },
  {
    title: "Docs search with Algolia",
    repoName: "docs",
    sessionCount: 3,
    documentCount: 5,
    ageInDays: 14,
  },
  {
    title: "Webhook signature rotation",
    repoName: "platform",
    sessionCount: 2,
    documentCount: 3,
    ageInDays: 21,
  },
  {
    title: "Widget onboarding tour",
    repoName: "widget",
    sessionCount: 1,
    documentCount: 2,
    ageInDays: 30,
  },
];

const ARCHIVED_SESSIONS = [
  {
    title: "Benchmark against staging",
    taskIndex: 0,
    ageInDays: 1,
  },
  {
    title: "Try a CSS-only toggle",
    taskIndex: 2,
    ageInDays: 5,
  },
];

const ARCHIVED_REPOS: readonly string[] = ["platform", "widget", "docs"];

const DAY_MS = 86_400_000;
const ARCHIVED_IDS = 0x8000_0000_0000;

function hex(value: number, width: number): string {
  return value.toString(16).padStart(width, "0");
}

export function mockupTaskId(index: number): string {
  return `00000000-0000-4000-8000-${hex(index, 12)}`;
}

function taskTitle(index: number): string {
  const count = TASK_TITLES.length;
  const title = TASK_TITLES[index % count] ?? "";
  return index < count
    ? title
    : `${title} (${String(Math.floor(index / count) + 1)})`;
}

function sessionStatuses(index: number): readonly SeededStatus[] {
  return (
    SESSION_STATUSES.get(index) ??
    Array.from({ length: 1 + (index % 3) }, (): SeededStatus => "idle")
  );
}

function sessionTitle(index: number, place: number): string {
  if (index === 0) {
    return FIRST_TASK_SESSION_TITLES[place] ?? "";
  }
  const count = sessionStatuses(index).length;
  return (
    SESSION_TITLES[(index + count - 1 - place) % SESSION_TITLES.length] ?? ""
  );
}

function daysBefore(now: number, days: number): Date {
  return new Date(now - days * DAY_MS);
}

function liveTask(index: number, now: number): SeedTaskInput {
  const archivedSessions = [...ARCHIVED_SESSIONS.entries()]
    .filter(([, session]) => session.taskIndex === index)
    .map(([place, session]) => ({
      id: `00000000-0000-4000-9000-${hex(ARCHIVED_IDS + place, 12)}`,
      title: session.title,
      archivedAt: daysBefore(now, session.ageInDays),
    }));
  return {
    id: mockupTaskId(index),
    title: taskTitle(index),
    pinned: PINNED_INDEXES.has(index),
    sessions: [
      ...sessionStatuses(index).map((status, place) => ({
        id: `${hex(place + 1, 8)}-0000-4000-9000-${hex(index, 12)}`,
        title: sessionTitle(index, place),
        status,
      })),
      ...archivedSessions,
    ],
  };
}

function sessionsOf(count: number): { title: string }[] {
  return Array.from({ length: count }, (_unused, place) => ({
    title: SESSION_TITLES[place % SESSION_TITLES.length] ?? "",
  }));
}

function archivedTask(index: number, now: number): SeedTaskInput {
  const id = mockupTaskId(ARCHIVED_IDS + index);
  const mockup = ARCHIVED_TASKS[index];
  if (mockup !== undefined) {
    return {
      id,
      title: mockup.title,
      repoName: mockup.repoName,
      sessions: sessionsOf(mockup.sessionCount),
      archivedDocuments: mockup.documentCount,
      archivedAt: daysBefore(now, mockup.ageInDays),
    };
  }
  const made = index - ARCHIVED_TASKS.length;
  const title = TASK_TITLES[made % TASK_TITLES.length] ?? "";
  return {
    id,
    title: `${title} (archived ${String(made + 1)})`,
    repoName: ARCHIVED_REPOS[made % ARCHIVED_REPOS.length] ?? "platform",
    sessions: sessionsOf(1 + (made % 3)),
    archivedDocuments: made % 5,
    archivedAt: daysBefore(now, 31 + made),
  };
}

export function mockupTasks(count: number): SeedTaskInput[] {
  const now = Date.now();
  return [
    ...Array.from({ length: count }, (_unused, index) => liveTask(index, now)),
    ...Array.from(
      { length: Math.max(count, ARCHIVED_TASKS.length) },
      (_unused, index) => archivedTask(index, now),
    ),
  ];
}
