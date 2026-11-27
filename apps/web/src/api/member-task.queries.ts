import type { MemberDocumentPath, MemberTaskView } from "@repo/sdk";
import {
  type QueryClient,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";

import { useHostConnectionStatus } from "~/hooks/use-host-connection-status";
import { followAgainOnce } from "~/lib/follow-again-once";
import { orpc } from "~/lib/host";
import { memberTaskQuery } from "~/lib/host-queries";

export type MemberTask = NonNullable<MemberTaskView>;

type Follow = { queryClient: QueryClient; taskId: string; signal: AbortSignal };

type Stream = { readers: number; stop: AbortController };

const streams = new WeakMap<QueryClient, Map<string, Stream>>();

function rereadMissingDocumentPaths(
  queryClient: QueryClient,
  taskId: string,
): void {
  const answers = queryClient.getQueriesData<MemberDocumentPath>({
    queryKey: orpc.team.documentPath.key({ input: { taskId } }),
  });
  for (const [queryKey, answer] of answers) {
    if (answer?.path === null) {
      void queryClient.invalidateQueries({ queryKey, exact: true });
    }
  }
}

async function follow({ queryClient, taskId, signal }: Follow): Promise<void> {
  const { queryKey } = memberTaskQuery(taskId);
  const views = await orpc.team.watchTask.call(
    { taskId, after: 0 },
    { signal },
  );
  for await (const view of views) {
    queryClient.setQueryData(queryKey, view);
    rereadMissingDocumentPaths(queryClient, taskId);
  }
}

function readStream(queryClient: QueryClient, taskId: string): () => void {
  const byTask = streams.get(queryClient) ?? new Map<string, Stream>();
  streams.set(queryClient, byTask);
  let stream = byTask.get(taskId);
  if (stream === undefined) {
    const stop = new AbortController();
    stream = { readers: 0, stop };
    byTask.set(taskId, stream);
    void followAgainOnce(queryClient, {
      name: "task of a member",
      signal: stop.signal,
      follow: (signal) => follow({ queryClient, taskId, signal }),
      rereads: memberTaskQuery(taskId).queryKey,
    });
  }
  const read = stream;
  read.readers += 1;
  return () => {
    read.readers -= 1;
    if (read.readers === 0) {
      read.stop.abort();
      byTask.delete(taskId);
    }
  };
}

export function useMemberTask(
  taskId: string,
  { follow: wanted }: { follow: boolean },
) {
  const queryClient = useQueryClient();
  const connection = useHostConnectionStatus();
  const query = useQuery(memberTaskQuery(taskId));
  const following = wanted && connection === "connected";
  useEffect(() => {
    if (!following) {
      return;
    }
    return readStream(queryClient, taskId);
  }, [following, taskId, queryClient]);
  return query;
}
