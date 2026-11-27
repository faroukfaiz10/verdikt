import { layoutColumn } from "~/features/comments/lib/column-layout";
import type { AnchoredThread, ColumnBand } from "~/lib/comment-anchor";

export type CardState = "open" | "collapsed";

export type PlacedCard<T> = {
  thread: T;
  state: CardState;
  top: number;
  height: number;
};

const CARD_INSET = 6;
const GAP = 8;
const FLOOR = 48;
const ESTIMATED_HEIGHT: Record<CardState, number> = {
  collapsed: 96,
  open: 240,
};

export const DRAFT_CARD = "draft";

export function heightKeyOf(id: string, state: CardState): string {
  return `${id}:${state}`;
}

function draftItemOf(
  top: number,
  heights: ReadonlyMap<string, number>,
): { id: string; want: number; height: number } {
  return {
    id: DRAFT_CARD,
    want: top - CARD_INSET,
    height:
      heights.get(heightKeyOf(DRAFT_CARD, "open")) ?? ESTIMATED_HEIGHT.open,
  };
}

export function placeCards<T extends { id: string }>({
  threads,
  placed,
  tops,
  selected,
  heights,
  draft,
}: {
  threads: readonly T[];
  placed: ReadonlyMap<string, AnchoredThread | null> | null;
  tops: ReadonlyMap<string, number> | undefined;
  selected: string | null;
  heights: ReadonlyMap<string, number>;
  draft: number | null;
}): {
  cards: PlacedCard<T>[];
  draft: number | null;
  pinned: string | null;
  extent: number;
} {
  const pinned = draft === null ? selected : DRAFT_CARD;
  const cards = threads
    .flatMap((thread) => {
      const top = tops?.get(thread.id);
      if (top === undefined || (placed?.get(thread.id) ?? null) === null) {
        return [];
      }
      const state: CardState = thread.id === pinned ? "open" : "collapsed";
      const height =
        heights.get(heightKeyOf(thread.id, state)) ?? ESTIMATED_HEIGHT[state];
      return [{ thread, state, want: top - CARD_INSET, height }];
    })
    .toSorted((a, b) => a.want - b.want);
  const items = cards.map(({ thread, want, height }) => ({
    id: thread.id,
    want,
    height,
  }));
  const composing = draft === null ? [] : [draftItemOf(draft, heights)];
  const layout = layoutColumn({
    items: [...items, ...composing].toSorted((a, b) => a.want - b.want),
    pinned,
    gap: GAP,
    floor: FLOOR,
  });
  return {
    pinned,
    cards: cards.map(({ thread, state, height }) => ({
      thread,
      state,
      top: layout.tops.get(thread.id) ?? FLOOR,
      height,
    })),
    draft: draft === null ? null : (layout.tops.get(DRAFT_CARD) ?? FLOOR),
    extent: layout.extent,
  };
}

export function cardsInBand<T extends { id: string }>({
  cards,
  band,
  pinned,
}: {
  cards: readonly PlacedCard<T>[];
  band: ColumnBand;
  pinned: string | null;
}): PlacedCard<T>[] {
  return cards.filter(
    ({ thread, top, height }) =>
      thread.id === pinned || (top < band.end && top + height > band.start),
  );
}
