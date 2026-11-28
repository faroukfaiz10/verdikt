import type { ShortcutFired } from "@repo/sdk/electron-bridge";

import { onShortcut } from "~/lib/host";
import { loadedCode, loadedComponent } from "~/lib/loaded-code";

const early: ShortcutFired[] = [];
const stopKeeping = onShortcut((fired) => early.push(fired));

const PageShortcuts = loadedComponent(
  loadedCode(
    () =>
      import("~/features/shortcuts/components/page-shortcuts").then(
        (module) => module.PageShortcuts,
      ),
    "shortcuts",
  ),
);

export function ShortcutsContainer() {
  return <PageShortcuts takeEarly={takeEarlyShortcuts} />;
}

function takeEarlyShortcuts(): ShortcutFired[] {
  stopKeeping();
  return early.splice(0);
}
