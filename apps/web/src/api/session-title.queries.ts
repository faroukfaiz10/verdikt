import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { useHostConnectionStatus } from "~/hooks/use-host-connection-status";
import { followAgainOnce } from "~/lib/follow-again-once";
import { orpc } from "~/lib/host";
import { taskListQuery } from "~/lib/host-queries";

async function follow(
  queryClient: QueryClient,
  signal: AbortSignal,
): Promise<void> {
  const titles = await orpc.session.watchTitles.call(undefined, { signal });
  while ((await titles.next()).done !== true) {
    void queryClient.invalidateQueries({
      queryKey: taskListQuery().queryKey,
    });
  }
}

export function useSessionTitleFeed(): void {
  const queryClient = useQueryClient();
  const connection = useHostConnectionStatus();
  useEffect(() => {
    if (connection !== "connected") {
      return;
    }
    const stop = new AbortController();
    void followAgainOnce(queryClient, {
      name: "session titles",
      signal: stop.signal,
      follow: (signal) => follow(queryClient, signal),
      rereads: taskListQuery().queryKey,
    });
    return () => {
      stop.abort();
    };
  }, [connection, queryClient]);
}
