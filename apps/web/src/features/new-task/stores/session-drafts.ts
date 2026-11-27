import { create } from "zustand";

import {
  readSessionDrafts,
  type SessionDrafts,
  withSessionDraft,
  writeSessionDrafts,
} from "~/features/new-task/lib/session-draft-storage";

type SessionDraftActions = {
  change: (taskId: string, text: string) => void;
  clear: (taskId: string) => void;
  restore: (taskId: string, text: string) => void;
};

type SessionDraftState = {
  drafts: SessionDrafts;
  actions: SessionDraftActions;
};

const useSessionDraftStore = create<SessionDraftState>()((set, get) => {
  const keep = (taskId: string, text: string): void => {
    const drafts = withSessionDraft(get().drafts, { taskId, text });
    set({ drafts });
    writeSessionDrafts(drafts);
  };

  return {
    drafts: readSessionDrafts(),
    actions: {
      change: keep,
      clear: (taskId) => {
        keep(taskId, "");
      },
      restore: (taskId, text) => {
        if ((get().drafts.get(taskId) ?? "") === "") {
          keep(taskId, text);
        }
      },
    },
  };
});

export function useSessionDraft(taskId: string): string {
  return useSessionDraftStore((state) => state.drafts.get(taskId) ?? "");
}

export function useSessionDraftActions(): SessionDraftActions {
  return useSessionDraftStore((state) => state.actions);
}
