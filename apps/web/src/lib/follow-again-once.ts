import type { QueryClient, QueryKey } from "@tanstack/react-query";

const OPENINGS = 2;

interface Feed {
  name: string;
  signal: AbortSignal;
  follow: (signal: AbortSignal) => Promise<void>;
  rereads: QueryKey;
}

export async function followAgainOnce(
  queryClient: QueryClient,
  feed: Feed,
): Promise<void> {
  for (let opening = 0; opening < OPENINGS; opening += 1) {
    const broke = await feed.follow(feed.signal).then(
      () => null,
      (error: unknown) => error,
    );
    if (feed.signal.aborted) {
      return;
    }
    if (broke !== null) {
      console.error(`Verdikt lost the ${feed.name}.`, broke);
    }
    void queryClient.invalidateQueries({ queryKey: feed.rereads });
  }
  console.error(
    `Verdikt stopped following the ${feed.name} until it connects again.`,
  );
}
