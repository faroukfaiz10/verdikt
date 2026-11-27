export function neighboursOf<Item>(items: Item[], item: Item): Item[] {
  const at = items.indexOf(item);
  return [...items.slice(at + 1), ...items.slice(0, at).toReversed()];
}
