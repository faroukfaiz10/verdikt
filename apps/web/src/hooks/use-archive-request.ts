import type { Task } from "@repo/sdk";
import { create } from "zustand";

type ArchiveRequestActions = {
  open: (task: Task) => void;
  close: () => void;
  begin: (taskId: string) => boolean;
  end: (taskId: string) => void;
};

type ArchiveRequestState = {
  task: Task | null;
  actions: ArchiveRequestActions;
};

const archivesRunning = new Set<string>();

const useArchiveRequestStore = create<ArchiveRequestState>()((set) => ({
  task: null,
  actions: {
    begin: (taskId) => {
      if (archivesRunning.has(taskId)) {
        return false;
      }
      archivesRunning.add(taskId);
      return true;
    },
    end: (taskId) => {
      archivesRunning.delete(taskId);
    },
    open: (task) => {
      set({ task });
    },
    close: () => {
      set({ task: null });
    },
  },
}));

export function useArchiveRequest(): Task | null {
  return useArchiveRequestStore((state) => state.task);
}

export function useArchiveRequestActions(): ArchiveRequestActions {
  return useArchiveRequestStore((state) => state.actions);
}
