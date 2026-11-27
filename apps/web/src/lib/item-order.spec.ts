import { expect, it } from "vitest";

import { arrangeById } from "~/lib/item-order";

const ITEMS = ["a", "b", "c"].map((id) => ({ id }));

function ids(items: { id: string }[]): string[] {
  return items.map((item) => item.id);
}

it("puts the items in the order of their ids", () => {
  expect(ids(arrangeById(ITEMS, ["c", "a", "b"]))).toEqual(["c", "a", "b"]);
});

it("leaves out an id no item has, and keeps an item the order lacks at the end", () => {
  expect(ids(arrangeById(ITEMS, ["c", "gone", "a"]))).toEqual(["c", "a", "b"]);
});
