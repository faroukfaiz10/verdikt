export const FILE_READS_AT_ONCE = 16;

interface InBatchesOptions<Item, Result> {
  size: number;
  map: (item: Item) => Promise<Result>;
  signal?: AbortSignal | undefined;
}

export async function inBatches<Item, Result>(
  items: readonly Item[],
  { size, map, signal }: InBatchesOptions<Item, Result>,
): Promise<Result[]> {
  const results: Result[] = [];
  for (let start = 0; start < items.length; start += size) {
    if (signal?.aborted === true) {
      break;
    }
    results.push(
      ...(await Promise.all(items.slice(start, start + size).map(map))),
    );
  }
  return results;
}
