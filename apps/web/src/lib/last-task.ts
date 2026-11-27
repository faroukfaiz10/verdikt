import type { Task } from "@repo/sdk";
import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";

import { taskListQuery } from "~/lib/host-queries";
import { loadQuery } from "~/lib/load-query";
import { type Place, rememberPlace } from "~/lib/recent-places";
import { firstInSidebar } from "~/lib/sidebar-sections";

const TASK_KEY = "verdikt:last-task";

const SESSION_KEY = "verdikt:last-session";

function remembered(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function rememberLastPlace(place: Place): void {
  rememberPlace(place);
  const { taskId, sessionId } = place;
  try {
    localStorage.setItem(TASK_KEY, taskId);
    if (sessionId === null) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, sessionId);
    }
  } catch {
    return;
  }
}

function landingTaskOf(
  tasks: readonly Task[] | null,
  taskId: string | null,
): Task | null {
  const kept = tasks?.find((task) => task.id === taskId);
  return kept ?? firstInSidebar(tasks ?? []) ?? null;
}

async function tasksToLandOn(
  queryClient: QueryClient,
): Promise<readonly Task[] | null> {
  const listed = loadQuery(queryClient, taskListQuery()).then(
    (list) => list.tasks,
    () => null,
  );
  const { queryKey } = taskListQuery();
  const cached = queryClient.getQueryData(queryKey);
  const outOfDate = queryClient.getQueryState(queryKey)?.isInvalidated ?? true;
  return cached === undefined || outOfDate ? listed : cached.tasks;
}

export async function landOnLastTask({
  context,
}: {
  context: { queryClient: QueryClient };
}): Promise<never> {
  const tasks = await tasksToLandOn(context.queryClient);
  const lastTaskId = remembered(TASK_KEY);
  const task = landingTaskOf(tasks, lastTaskId);
  const taskId = tasks === null ? lastTaskId : (task?.id ?? null);
  if (taskId === null) {
    throw redirect({ to: "/new-task", replace: true });
  }
  const lastSessionId = remembered(SESSION_KEY);
  const session =
    task?.id === lastTaskId
      ? task.sessions.find((candidate) => candidate.id === lastSessionId)
      : undefined;
  if (session !== undefined) {
    throw redirect({
      to: "/tasks/$taskId/sessions/$sessionId",
      params: { taskId, sessionId: session.id },
      replace: true,
    });
  }
  throw redirect({ to: "/tasks/$taskId", params: { taskId }, replace: true });
}
