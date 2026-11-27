import { expect, it } from "vitest";

import { layoutColumn } from "~/features/comments/lib/column-layout";

const GAP = 8;
const FLOOR = 48;

function topsOf(
  items: readonly { id: string; want: number; height: number }[],
  pinned: string | null = null,
): Record<string, number> {
  const { tops } = layoutColumn({ items, pinned, gap: GAP, floor: FLOOR });
  return Object.fromEntries(tops);
}

it("stacks cards at their anchors, pushing down only the ones that would overlap", () => {
  expect(
    topsOf([
      { id: "a", want: 100, height: 60 },
      { id: "b", want: 120, height: 40 },
      { id: "c", want: 400, height: 40 },
    ]),
  ).toEqual({ a: 100, b: 168, c: 400 });
});

it("keeps the selected card at its anchor, pushes the ones below and lifts the ones above", () => {
  expect(
    topsOf(
      [
        { id: "a", want: 100, height: 60 },
        { id: "b", want: 120, height: 40 },
        { id: "c", want: 150, height: 40 },
      ],
      "b",
    ),
  ).toEqual({ a: 52, b: 120, c: 168 });
});

it("lifts nothing above the floor, and lets the selected card go down instead", () => {
  expect(
    topsOf(
      [
        { id: "a", want: 60, height: 60 },
        { id: "b", want: 80, height: 40 },
        { id: "c", want: 90, height: 40 },
      ],
      "b",
    ),
  ).toEqual({ a: 48, b: 116, c: 164 });
});

it("puts no card above the floor", () => {
  expect(topsOf([{ id: "a", want: 10, height: 40 }])).toEqual({ a: 48 });
  expect(topsOf([{ id: "a", want: 10, height: 40 }], "a")).toEqual({ a: 48 });
});

it("moves neither the cards before nor the selected one when a later card gets its measured height", () => {
  const estimated = [
    { id: "a", want: 100, height: 60 },
    { id: "b", want: 120, height: 40 },
    { id: "c", want: 150, height: 40 },
    { id: "d", want: 170, height: 40 },
  ];
  const measured = estimated.map((item) =>
    item.id === "c" ? { ...item, height: 140 } : item,
  );

  expect(topsOf(measured, "b")).toEqual({ a: 52, b: 120, c: 168, d: 316 });
  expect(topsOf(measured)).toEqual({ a: 100, b: 168, c: 216, d: 364 });
});

it("gives back the first layout when a thread leaves and comes back", () => {
  const items = [
    { id: "a", want: 100, height: 60 },
    { id: "b", want: 120, height: 40 },
    { id: "c", want: 150, height: 40 },
  ];
  const before = topsOf(items, "b");
  topsOf(
    items.filter((item) => item.id !== "a"),
    "b",
  );

  expect(topsOf(items, "b")).toEqual(before);
});

it("says how far down the column reaches", () => {
  expect(
    layoutColumn({
      items: [
        { id: "a", want: 100, height: 60 },
        { id: "b", want: 400, height: 40 },
      ],
      pinned: null,
      gap: GAP,
      floor: FLOOR,
    }).extent,
  ).toBe(440);
});

it("lays out an empty column", () => {
  const layout = layoutColumn({
    items: [],
    pinned: "a",
    gap: GAP,
    floor: FLOOR,
  });

  expect(layout.tops.size).toBe(0);
  expect(layout.extent).toBe(0);
});
