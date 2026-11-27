import { create } from "zustand";

import {
  type CardState,
  heightKeyOf,
} from "~/features/comments/lib/column-cards";

type CardSize = { id: string; state: CardState; height: number };

type ColumnHeightActions = {
  measure: (key: string, sizes: readonly CardSize[]) => void;
  forget: (key: string) => void;
};

type ColumnHeightsState = {
  heights: ReadonlyMap<string, ReadonlyMap<string, number>>;
  actions: ColumnHeightActions;
};

const NO_HEIGHTS: ReadonlyMap<string, number> = new Map();

const useColumnHeightsStore = create<ColumnHeightsState>()((set, get) => ({
  heights: new Map(),
  actions: {
    measure: (key, sizes) => {
      const { heights } = get();
      const held = heights.get(key) ?? NO_HEIGHTS;
      const changed = sizes.filter(
        ({ id, state, height }) => held.get(heightKeyOf(id, state)) !== height,
      );
      if (changed.length === 0) return;
      const next = new Map(held);
      for (const { id, state, height } of changed) {
        next.set(heightKeyOf(id, state), height);
      }
      set({ heights: new Map(heights).set(key, next) });
    },
    forget: (key) => {
      const { heights } = get();
      if (!heights.has(key)) return;
      const next = new Map(heights);
      next.delete(key);
      set({ heights: next });
    },
  },
}));

export function useColumnHeights(key: string): ReadonlyMap<string, number> {
  return useColumnHeightsStore((state) => state.heights.get(key) ?? NO_HEIGHTS);
}

export function useColumnHeightActions(): ColumnHeightActions {
  return useColumnHeightsStore((state) => state.actions);
}
