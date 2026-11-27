import { useSyncExternalStore } from "react";

let lastFocusEvent: boolean | undefined;

function subscribe(listener: () => void): () => void {
  const focus = (): void => {
    lastFocusEvent = true;
    listener();
  };
  const blur = (): void => {
    lastFocusEvent = false;
    listener();
  };
  window.addEventListener("focus", focus);
  window.addEventListener("blur", blur);
  document.addEventListener("visibilitychange", listener);
  return () => {
    window.removeEventListener("focus", focus);
    window.removeEventListener("blur", blur);
    document.removeEventListener("visibilitychange", listener);
  };
}

function windowFocused(): boolean {
  return (
    (lastFocusEvent ?? document.hasFocus()) &&
    document.visibilityState === "visible"
  );
}

export function useWindowFocused(): boolean {
  return useSyncExternalStore(subscribe, windowFocused);
}
