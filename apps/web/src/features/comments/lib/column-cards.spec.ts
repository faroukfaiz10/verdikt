import { expect, it } from "vitest";

import {
  DRAFT_CARD,
  heightKeyOf,
  placeCards,
} from "~/features/comments/lib/column-cards";
import type { AnchoredThread } from "~/lib/comment-anchor";

const ANCHORED: AnchoredThread = {
  placement: { block: 0, unit: 0, start: 0, end: 3 },
  source: { line: 0, columns: null },
};

function placedOf(
  ...ids: readonly string[]
): ReadonlyMap<string, AnchoredThread | null> {
  return new Map(ids.map((id) => [id, ANCHORED]));
}

function cardTopsOf(
  quotes: Record<string, number>,
  {
    selected = null,
    heights = new Map(),
  }: { selected?: string | null; heights?: ReadonlyMap<string, number> } = {},
): [string, string, number][] {
  return placeCards({
    threads: Object.keys(quotes).map((id) => ({ id })),
    placed: placedOf(...Object.keys(quotes)),
    tops: new Map(Object.entries(quotes)),
    selected,
    heights,
    draft: null,
  }).cards.map(({ thread, state, top }) => [thread.id, state, top]);
}

it("sets a card 6 px above the first line of its quote, in the order of the quotes", () => {
  expect(cardTopsOf({ far: 400, near: 100 })).toEqual([
    ["near", "collapsed", 94],
    ["far", "collapsed", 394],
  ]);
});

it("never sets a card above the floor of 48 px", () => {
  expect(cardTopsOf({ top: 20 })).toEqual([["top", "collapsed", 48]]);
});

it("opens the selected card and leaves room for an open card until it is measured", () => {
  expect(cardTopsOf({ a: 100, b: 110 }, { selected: "a" })).toEqual([
    ["a", "open", 94],
    ["b", "collapsed", 342],
  ]);
  expect(cardTopsOf({ a: 100, b: 110 })).toEqual([
    ["a", "collapsed", 94],
    ["b", "collapsed", 198],
  ]);
});

it("uses the height measured for the state the card is in", () => {
  const heights = new Map([
    [heightKeyOf("a", "collapsed"), 50],
    [heightKeyOf("a", "open"), 300],
  ]);

  expect(cardTopsOf({ a: 100, b: 110 }, { heights })).toEqual([
    ["a", "collapsed", 94],
    ["b", "collapsed", 152],
  ]);
  expect(cardTopsOf({ a: 100, b: 110 }, { selected: "a", heights })).toEqual([
    ["a", "open", 94],
    ["b", "collapsed", 402],
  ]);
});

it("leaves out an outdated thread, one without a measured top, and all before anchoring", () => {
  const threads = [{ id: "kept" }, { id: "outdated" }, { id: "unmeasured" }];
  const tops = new Map([
    ["kept", 100],
    ["outdated", 200],
  ]);
  const placed = new Map<string, AnchoredThread | null>([
    ["kept", ANCHORED],
    ["outdated", null],
    ["unmeasured", ANCHORED],
  ]);
  const base = {
    threads,
    tops,
    selected: null,
    heights: new Map(),
    draft: null,
  };

  expect(
    placeCards({ ...base, placed }).cards.map(({ thread }) => thread.id),
  ).toEqual(["kept"]);
  expect(placeCards({ ...base, placed: null }).cards).toEqual([]);
  expect(placeCards({ ...base, placed, tops: undefined }).cards).toEqual([]);
});

it("pins the composer 6 px above its quote and keeps the cards around it", () => {
  const placed = placeCards({
    threads: [{ id: "a" }, { id: "b" }],
    placed: placedOf("a", "b"),
    tops: new Map([
      ["a", 100],
      ["b", 300],
    ]),
    selected: null,
    heights: new Map([[heightKeyOf(DRAFT_CARD, "open"), 150]]),
    draft: 280,
  });

  expect(placed.draft).toBe(274);
  expect(placed.cards.map(({ thread, top }) => [thread.id, top])).toEqual([
    ["a", 94],
    ["b", 432],
  ]);
});

it("places no composer without a draft, and pins the selected card", () => {
  const placed = placeCards({
    threads: [{ id: "a" }],
    placed: placedOf("a"),
    tops: new Map([["a", 100]]),
    selected: "a",
    heights: new Map(),
    draft: null,
  });

  expect(placed.draft).toBeNull();
  expect(placed.pinned).toBe("a");
});

it("pins the composer and opens no thread card while a draft is open", () => {
  const placed = placeCards({
    threads: [{ id: "a" }, { id: "b" }],
    placed: placedOf("a", "b"),
    tops: new Map([
      ["a", 100],
      ["b", 300],
    ]),
    selected: "a",
    heights: new Map(),
    draft: 280,
  });

  expect(placed.pinned).toBe(DRAFT_CARD);
  expect(placed.cards.map(({ thread, state }) => [thread.id, state])).toEqual([
    ["a", "collapsed"],
    ["b", "collapsed"],
  ]);
});
