import { useParams } from "@tanstack/react-router";
import { useEffect } from "react";

import { useOwnTaskId } from "~/hooks/use-own-task-id";
import { rememberLastPlace } from "~/lib/last-task";

export function useRememberLastPlace(): void {
  const openTaskId = useOwnTaskId();
  const openSessionId = useParams({
    strict: false,
    select: (params) => params.sessionId ?? null,
  });

  useEffect(() => {
    if (openTaskId !== null) {
      rememberLastPlace({ taskId: openTaskId, sessionId: openSessionId });
    }
  }, [openTaskId, openSessionId]);
}
