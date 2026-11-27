import type { RestoreRunSnapshot } from "@repo/sdk";
import {
  type QueryClient,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";

import { orpc } from "~/lib/host";
import { restoreRunQuery, taskListQuery } from "~/lib/host-queries";

type Follow = {
  queryClient: QueryClient;
  taskId: string;
  signal: AbortSignal;
};

function isLive(snapshot: RestoreRunSnapshot | undefined): boolean {
  return snapshot?.run?.failure === null;
}

async function follow({ queryClient, taskId, signal }: Follow): Promise<void> {
  const { queryKey } = restoreRunQuery(taskId);
  const after = queryClient.getQueryData(queryKey)?.next ?? 0;
  const snapshots = await orpc.task.watchRestore.call(
    { taskId, after },
    { signal },
  );
  for await (const snapshot of snapshots) {
    const known = queryClient.getQueryData(queryKey);
    if (known !== undefined && snapshot.next < known.next) {
      continue;
    }
    if (snapshot.run?.step !== known?.run?.step) {
      const reread = queryClient.invalidateQueries({
        queryKey: taskListQuery().queryKey,
      });
      if (snapshot.run === null) {
        await reread;
      }
    }
    const updatedAt =
      queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? Date.now();
    queryClient.setQueryData(queryKey, snapshot, { updatedAt });
  }
}

export function useRestoreRun(taskId: string) {
  const queryClient = useQueryClient();
  const query = useQuery(restoreRunQuery(taskId));
  const live = isLive(query.data);
  const fetchedAt = query.dataUpdatedAt;
  useEffect(() => {
    if (!live || fetchedAt === 0) {
      return;
    }
    const stop = new AbortController();
    const { queryKey } = restoreRunQuery(taskId);
    const readAgain = (): void => {
      if (!stop.signal.aborted && isLive(queryClient.getQueryData(queryKey))) {
        void queryClient.invalidateQueries({ queryKey });
      }
    };
    follow({ queryClient, taskId, signal: stop.signal }).then(
      readAgain,
      readAgain,
    );
    return () => {
      stop.abort();
    };
  }, [live, fetchedAt, taskId, queryClient]);
  return query;
}
