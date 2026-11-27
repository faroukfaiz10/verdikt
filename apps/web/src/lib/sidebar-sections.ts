import type { Task } from "@repo/sdk";

export const SIDEBAR_SECTIONS = [
  { pinned: true, key: "label:pinned", text: "Pinned" },
  { pinned: false, key: "label:tasks", text: "Tasks" },
] as const;

export function tasksInSidebarOrder(tasks: readonly Task[]): Task[] {
  return SIDEBAR_SECTIONS.flatMap(({ pinned }) =>
    tasks.filter((task) => task.pinned === pinned),
  );
}

export function firstInSidebar(tasks: readonly Task[]): Task | undefined {
  return tasksInSidebarOrder(tasks)[0];
}
