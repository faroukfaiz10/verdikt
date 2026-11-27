import { create } from "zustand";

import {
  type ColumnGeometry,
  sameColumnGeometry,
  sameTops,
} from "~/lib/comment-anchor";

type ColumnGeometryActions = {
  place: (key: string, geometry: ColumnGeometry) => void;
  forget: (key: string) => void;
};

type ColumnGeometryState = {
  geometries: ReadonlyMap<string, ColumnGeometry>;
  actions: ColumnGeometryActions;
};

const useColumnGeometryStore = create<ColumnGeometryState>()((set, get) => ({
  geometries: new Map(),
  actions: {
    place: (key, geometry) => {
      const { geometries } = get();
      const previous = geometries.get(key) ?? null;
      if (sameColumnGeometry(previous, geometry)) return;
      const tops =
        previous !== null && sameTops(previous.tops, geometry.tops)
          ? previous.tops
          : geometry.tops;
      set({ geometries: new Map(geometries).set(key, { ...geometry, tops }) });
    },
    forget: (key) => {
      const { geometries } = get();
      if (!geometries.has(key)) return;
      const next = new Map(geometries);
      next.delete(key);
      set({ geometries: next });
    },
  },
}));

export function useColumnGeometry(key: string): ColumnGeometry | null {
  return useColumnGeometryStore((state) => state.geometries.get(key) ?? null);
}

export function useColumnGeometryActions(): ColumnGeometryActions {
  return useColumnGeometryStore((state) => state.actions);
}
