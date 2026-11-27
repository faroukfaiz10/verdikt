import { create } from "zustand";

type SessionWakingState = { waking: ReadonlySet<string> };

const useSessionWakingStore = create<SessionWakingState>()(() => ({
  waking: new Set(),
}));

export function startWaking(sessionId: string): void {
  useSessionWakingStore.setState(({ waking }) =>
    waking.has(sessionId) ? {} : { waking: new Set(waking).add(sessionId) },
  );
}

export function endWaking(sessionId: string): void {
  useSessionWakingStore.setState(({ waking }) =>
    waking.has(sessionId)
      ? { waking: new Set([...waking].filter((id) => id !== sessionId)) }
      : {},
  );
}

export function readSessionWaking(sessionId: string): boolean {
  return useSessionWakingStore.getState().waking.has(sessionId);
}

export function useSessionWaking(sessionId: string): boolean {
  return useSessionWakingStore((state) => state.waking.has(sessionId));
}
