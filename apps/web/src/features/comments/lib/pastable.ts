import type { Session, Task } from "@repo/sdk";

import type { PasteRequest } from "~/hooks/use-paste-request";

export type PasteChoice = {
  session: Session;
  taskId: string;
  taskTitle: string | null;
  pastable: boolean;
};

function isPastable(session: Pick<Session, "state">): boolean {
  return session.state === "on";
}

export function pasteChoicesOf(
  tasks: readonly Task[],
  { taskId, owner }: Pick<PasteRequest, "taskId" | "owner">,
): readonly PasteChoice[] {
  if (owner === "me") {
    const sessions = tasks.find((task) => task.id === taskId)?.sessions ?? [];
    return sessions.map((session) => ({
      session,
      taskId,
      taskTitle: null,
      pastable: isPastable(session),
    }));
  }
  return tasks.flatMap((task) =>
    task.sessions.filter(isPastable).map((session) => ({
      session,
      taskId: task.id,
      taskTitle: task.title,
      pastable: true,
    })),
  );
}
