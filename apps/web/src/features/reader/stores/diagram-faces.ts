import { create } from "zustand";

import type { ColouredPart } from "~/features/reader/lib/engine/engine-protocol";

export type DiagramFace = "drawn" | "source";

type FacesActions = { show: (key: string, face: DiagramFace) => void };

type FacesState = { sourced: ReadonlySet<string>; actions: FacesActions };

const REMEMBERED = 256;

const useFacesStore = create<FacesState>()((set) => ({
  sourced: new Set(),
  actions: {
    show: (key, face) => {
      set((state) => {
        if (state.sourced.has(key) === (face === "source")) return state;
        const sourced = new Set(state.sourced);
        if (face === "drawn") {
          sourced.delete(key);
          return { sourced };
        }
        sourced.add(key);
        for (const oldest of sourced) {
          if (sourced.size <= REMEMBERED) break;
          sourced.delete(oldest);
        }
        return { sourced };
      });
    },
  },
}));

function keyOf({ fingerprint, target }: ColouredPart): string {
  return `${fingerprint}\n${JSON.stringify(target)}`;
}

export function useDiagramFace(
  part: ColouredPart,
): [DiagramFace, (face: DiagramFace) => void] {
  const key = keyOf(part);
  const face = useFacesStore((state) =>
    state.sourced.has(key) ? "source" : "drawn",
  );
  const { show } = useFacesStore((state) => state.actions);
  return [
    face,
    (next) => {
      show(key, next);
    },
  ];
}
