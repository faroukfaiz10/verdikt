import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

const listeners = new Set<() => void>();

let now: Date | null = null;

let ticking: ReturnType<typeof setInterval> | null = null;

function tick(): void {
  now = new Date();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  ticking ??= setInterval(tick, MINUTE);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0 || ticking === null) return;
    clearInterval(ticking);
    ticking = null;
  };
}

function current(): Date {
  if (
    now === null ||
    (ticking === null && Math.abs(Date.now() - now.getTime()) >= MINUTE)
  ) {
    now = new Date();
  }
  return now;
}

export function useNow(): Date {
  return useSyncExternalStore(subscribe, current);
}
