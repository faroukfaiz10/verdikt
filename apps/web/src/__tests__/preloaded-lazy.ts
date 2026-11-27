import type * as React from "react";
import { vi } from "vitest";

type Lazy = <P extends object>(
  load: () => Promise<{ default: React.ComponentType<P> }>,
) => React.FunctionComponent<P>;

const loading = new Set<Promise<unknown>>();

export async function preloadedReact(): Promise<
  Omit<typeof React, "lazy"> & { lazy: Lazy }
> {
  const actual = await vi.importActual<typeof React>("react");
  const lazy: Lazy = (load) => {
    const started = load();
    let loaded: (typeof started extends Promise<infer M> ? M : never) | null =
      null;
    loading.add(
      started.then((module) => {
        loaded = module;
        return module;
      }),
    );
    const Suspending = actual.lazy(() => started);
    return function Preloaded(props) {
      return loaded === null
        ? actual.createElement(Suspending, props)
        : actual.createElement(loaded.default, props);
    };
  };
  return { ...actual, lazy };
}

export async function preloadLazy(): Promise<void> {
  const pending = [...loading];
  loading.clear();
  await Promise.all(pending);
}
