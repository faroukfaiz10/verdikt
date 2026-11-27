import type { ArchivedList, ArchivedSession, ArchivedTask } from "@repo/sdk";

import {
  type Candidate,
  type Filterable,
  filter,
  prepare,
  type Span,
} from "~/lib/match";
import { whenIdle } from "~/lib/when-idle";

export type ArchivedRow =
  | { kind: "label"; section: "tasks" | "sessions"; count: number }
  | { kind: "task"; task: ArchivedTask; nameMarks: readonly Span[] }
  | {
      kind: "session";
      session: ArchivedSession;
      nameMarks: readonly Span[];
      contextMarks: readonly Span[];
    };

const SLICE_MS = 8;

const LABEL_HEIGHT = 32;
const ROW_HEIGHT = 44;
const SESSIONS_LABEL_GAP = 12;

export function archivedRowHeight(row: ArchivedRow): number {
  if (row.kind !== "label") {
    return ROW_HEIGHT;
  }
  return row.section === "sessions"
    ? LABEL_HEIGHT + SESSIONS_LABEL_GAP
    : LABEL_HEIGHT;
}

function taskCandidate(task: ArchivedTask): Candidate {
  return { name: task.title, context: null };
}

function sessionCandidate(session: ArchivedSession): Candidate {
  return { name: session.title, context: session.taskTitle };
}

function tasksSource(archived: ArchivedList): Filterable<ArchivedTask> {
  return { rows: archived.tasks, candidate: taskCandidate };
}

function sessionsSource(archived: ArchivedList): Filterable<ArchivedSession> {
  return { rows: archived.sessions, candidate: sessionCandidate };
}

export function archivedRows(
  archived: ArchivedList,
  query: string,
): readonly ArchivedRow[] {
  const tasks = filter(tasksSource(archived), query);
  const sessions = filter(sessionsSource(archived), query);
  const rows: ArchivedRow[] = [];
  if (tasks.length > 0) {
    rows.push({ kind: "label", section: "tasks", count: tasks.length });
    for (const hit of tasks) {
      rows.push({ kind: "task", task: hit.row, nameMarks: hit.nameMarks });
    }
  }
  if (sessions.length > 0) {
    rows.push({ kind: "label", section: "sessions", count: sessions.length });
    for (const hit of sessions) {
      rows.push({
        kind: "session",
        session: hit.row,
        nameMarks: hit.nameMarks,
        contextMarks: hit.contextMarks,
      });
    }
  }
  return rows;
}

function prepareArchived(archived: ArchivedList, more: () => boolean): boolean {
  return (
    prepare(tasksSource(archived), more) &&
    prepare(sessionsSource(archived), more)
  );
}

export function prepareWhenIdle(archived: ArchivedList): () => void {
  const pending = { cancel: () => {} };
  const slice = () => {
    const end = performance.now() + SLICE_MS;
    if (!prepareArchived(archived, () => performance.now() < end)) {
      pending.cancel = whenIdle(slice);
    }
  };
  pending.cancel = whenIdle(slice);
  return () => {
    pending.cancel();
  };
}
