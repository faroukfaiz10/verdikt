import { vi } from "vitest";
import type * as Zustand from "zustand";

const actual = await vi.importActual<typeof Zustand>("zustand");

const resets = new Set<() => void>();

export function create<T>(): (
  initializer: Zustand.StateCreator<T>,
) => Zustand.UseBoundStore<Zustand.StoreApi<T>> {
  return (initializer) => {
    const store = actual.create<T>()(initializer);
    const first = store.getInitialState();
    resets.add(() => {
      store.setState(first, true);
    });
    return store;
  };
}

export function resetStores(): void {
  for (const reset of resets) reset();
}
