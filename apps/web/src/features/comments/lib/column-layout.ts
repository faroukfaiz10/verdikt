type ColumnItem = { id: string; want: number; height: number };

type ColumnLayout = { tops: ReadonlyMap<string, number>; extent: number };

type Spacing = { gap: number; floor: number };

function pushDown(
  items: readonly ColumnItem[],
  { tops, from, spacing }: { tops: number[]; from: number; spacing: Spacing },
): void {
  for (let index = Math.max(from, 0); index < items.length; index += 1) {
    const above = items[index - 1];
    const floor =
      above === undefined
        ? spacing.floor
        : (tops[index - 1] ?? 0) + above.height + spacing.gap;
    tops[index] = Math.max(tops[index] ?? 0, floor);
  }
}

function liftUp(
  items: readonly ColumnItem[],
  { tops, from, gap }: { tops: number[]; from: number; gap: number },
): void {
  for (let index = from - 1; index >= 0; index -= 1) {
    const height = items[index]?.height ?? 0;
    tops[index] = Math.min(
      tops[index] ?? 0,
      (tops[index + 1] ?? 0) - gap - height,
    );
  }
}

export function layoutColumn({
  items,
  pinned,
  gap,
  floor,
}: {
  items: readonly ColumnItem[];
  pinned: string | null;
  gap: number;
  floor: number;
}): ColumnLayout {
  const spacing = { gap, floor };
  const tops = items.map((item) => item.want);
  const anchor = items.findIndex((item) => item.id === pinned);
  if (anchor === -1) {
    pushDown(items, { tops, from: 0, spacing });
  } else {
    tops[anchor] = Math.max(floor, tops[anchor] ?? 0);
    pushDown(items, { tops, from: anchor + 1, spacing });
    liftUp(items, { tops, from: anchor, gap });
    if ((tops[0] ?? floor) < floor) {
      tops[0] = floor;
      pushDown(items, { tops, from: 1, spacing });
    }
  }
  const bottoms = items.map((item, index) => (tops[index] ?? 0) + item.height);
  const extent = Math.max(0, ...bottoms);
  return {
    tops: new Map(items.map((item, index) => [item.id, tops[index] ?? 0])),
    extent,
  };
}
