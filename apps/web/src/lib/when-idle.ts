const IDLE_FALLBACK_MS = 1000;

export function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const idle = window.requestIdleCallback(run);
    return () => {
      window.cancelIdleCallback(idle);
    };
  }
  const timer = window.setTimeout(run, IDLE_FALLBACK_MS);
  return () => {
    window.clearTimeout(timer);
  };
}
