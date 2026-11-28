import { useEffect, useSyncExternalStore } from "react";

export type LoadedCode<Loaded> = {
  load: () => void;
  subscribe: (listener: () => void) => () => void;
  loaded: () => Loaded | null;
};

export function loadedCode<Loaded>(
  load: () => Promise<Loaded>,
  what: string,
): LoadedCode<Loaded> {
  const listeners = new Set<() => void>();
  let loaded: Loaded | null = null;
  let loading: Promise<void> | null = null;
  function show(code: Loaded): void {
    loaded = code;
    for (const listener of listeners) listener();
  }
  function reportLoadFailure(error: unknown): void {
    loading = null;
    console.error(`Verdikt could not load its ${what}.`, error);
  }
  return {
    load: () => {
      loading ??= load().then(show, reportLoadFailure);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    loaded: () => loaded,
  };
}

export function useLoadedCode<Loaded>(code: LoadedCode<Loaded>): Loaded | null {
  const loaded = useSyncExternalStore(code.subscribe, code.loaded);
  useEffect(() => {
    if (loaded === null) code.load();
  }, [code, loaded]);
  return loaded;
}
