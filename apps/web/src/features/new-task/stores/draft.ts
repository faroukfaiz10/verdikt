import { create } from "zustand";

import { readDraft, writeDraft } from "~/features/new-task/lib/draft-storage";

type DraftActions = {
  change: (text: string) => void;
  clear: () => void;
  restore: (text: string) => void;
};

type DraftState = {
  text: string;
  actions: DraftActions;
};

const useDraftStore = create<DraftState>()((set, get) => {
  const keep = (text: string): void => {
    set({ text });
    writeDraft(text);
  };

  return {
    text: readDraft(),
    actions: {
      change: keep,
      clear: () => {
        keep("");
      },
      restore: (text) => {
        if (get().text === "") {
          keep(text);
        }
      },
    },
  };
});

export function useDraft(): string {
  return useDraftStore((state) => state.text);
}

export function useDraftActions(): DraftActions {
  return useDraftStore((state) => state.actions);
}
