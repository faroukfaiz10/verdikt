type Identified = { id: string };

export function arrangeById<Item extends Identified>(
  items: readonly Item[],
  order: readonly string[],
): Item[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered = new Set(order);
  return [
    ...order.flatMap((id) => byId.get(id) ?? []),
    ...items.filter((item) => !ordered.has(item.id)),
  ];
}
