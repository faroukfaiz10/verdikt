import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { useHostConnectionStatus } from "~/hooks/use-host-connection-status";
import { useTaskRunningActions } from "~/hooks/use-task-running";
import { followAgainOnce } from "~/lib/follow-again-once";
import { orpc } from "~/lib/host";
import { taskListQuery } from "~/lib/host-queries";

type Store = ReturnType<typeof useTaskRunningActions>;

async function follow(store: Store, signal: AbortSignal): Promise<void> {
  const batches = await orpc.task.watchRunning.call(undefined, { signal });
  for await (const { changes } of batches) {
    store.apply(changes);
  }
}

export function useTaskRunningFeed(): void {
  const queryClient = useQueryClient();
  const store = useTaskRunningActions();
  const connection = useHostConnectionStatus();
  useEffect(() => {
    if (connection !== "connected") {
      return;
    }
    const stop = new AbortController();
    void followAgainOnce(queryClient, {
      name: "task readings",
      signal: stop.signal,
      follow: (signal) => follow(store, signal),
      rereads: taskListQuery().queryKey,
    });
    return () => {
      stop.abort();
    };
  }, [connection, queryClient, store]);
}
