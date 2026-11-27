export interface MockupArchivedTask {
  title: string;
  repoName: string;
  sessionCount: number;
  documentCount: number;
  ageInDays: number;
}

export interface MockupArchivedSession {
  title: string;
  taskIndex: number;
  taskTitle: string;
  repoName: string;
  ageInDays: number;
}

export const MOCKUP_ARCHIVED_TASKS: readonly MockupArchivedTask[] = [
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

export const MOCKUP_ARCHIVED_SESSIONS: readonly MockupArchivedSession[] = [
  {
    title: "Benchmark against staging",
    taskIndex: 0,
    taskTitle: "Rate limiting on the public API",
    repoName: "platform",
    ageInDays: 1,
  },
  {
    title: "Try a CSS-only toggle",
    taskIndex: 2,
    taskTitle: "Widget dark mode",
    repoName: "widget",
    ageInDays: 5,
  },
];

export const MOCKUP_ARCHIVED_REPOS: readonly string[] = [
  "platform",
  "widget",
  "docs",
];
