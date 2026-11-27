import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { useHostConnectionStatus } from "~/hooks/use-host-connection-status";
import { useSessionStatusActions } from "~/hooks/use-session-statuses";
import { followAgainOnce } from "~/lib/follow-again-once";
import { orpc } from "~/lib/host";
import { taskListQuery } from "~/lib/host-queries";

type Store = ReturnType<typeof useSessionStatusActions>;

async function follow(store: Store, signal: AbortSignal): Promise<void> {
  const batches = await orpc.session.watchStatuses.call(undefined, {
    signal,
  });
  let first = true;
  for await (const { changes } of batches) {
    if (first) {
      first = false;
      store.replace(changes);
    } else {
      store.apply(changes);
    }
  }
}

export function useSessionStatusFeed(): void {
  const queryClient = useQueryClient();
  const store = useSessionStatusActions();
  const connection = useHostConnectionStatus();
  useEffect(() => {
    if (connection !== "connected") {
      return;
    }
    const stop = new AbortController();
    void followAgainOnce(queryClient, {
      name: "session statuses",
      signal: stop.signal,
      follow: (signal) => follow(store, signal),
      rereads: taskListQuery().queryKey,
    });
    return () => {
      stop.abort();
    };
  }, [connection, queryClient, store]);
}
