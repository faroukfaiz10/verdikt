import type { CommentThread } from "@repo/sdk";
import { create } from "zustand";

import type { DocumentOwner } from "~/components/app-shell/comment-surface";

export type PasteRequest = {
  taskId: string;
  owner: DocumentOwner;
  path: string;
  threads: readonly CommentThread[];
  outdated: ReadonlySet<string>;
  all: boolean;
};

type PasteRequestActions = {
  open: (request: PasteRequest) => void;
  close: () => void;
};

type PasteRequestState = {
  request: PasteRequest | null;
  actions: PasteRequestActions;
};

const usePasteRequestStore = create<PasteRequestState>()((set) => ({
  request: null,
  actions: {
    open: (request) => {
      set({ request });
    },
    close: () => {
      set({ request: null });
    },
  },
}));

export function usePasteRequest(): PasteRequest | null {
  return usePasteRequestStore((state) => state.request);
}

export function usePasteRequestActions(): PasteRequestActions {
  return usePasteRequestStore((state) => state.actions);
}
