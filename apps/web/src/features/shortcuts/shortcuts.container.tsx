import type { ShortcutFired } from "@repo/sdk/electron-bridge";
import { lazy, Suspense } from "react";

import { onShortcut } from "~/lib/host";

const early: ShortcutFired[] = [];
const stopKeeping = onShortcut((fired) => early.push(fired));

const LazyPageShortcuts = lazy(() =>
  import("~/features/shortcuts/components/page-shortcuts").then((module) => ({
    default: module.PageShortcuts,
  })),
);

export function ShortcutsContainer() {
  return (
    <Suspense fallback={null}>
      <LazyPageShortcuts takeEarly={takeEarlyShortcuts} />
    </Suspense>
  );
}

function takeEarlyShortcuts(): ShortcutFired[] {
  stopKeeping();
  return early.splice(0);
}
