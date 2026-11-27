import { useParams } from "@tanstack/react-router";

import { useOnMemberTask } from "~/hooks/use-on-member-task";

export function useOwnTaskId(): string | null {
  const taskId = useParams({
    strict: false,
    select: (params) => params.taskId ?? null,
  });
  return useOnMemberTask() ? null : taskId;
}
