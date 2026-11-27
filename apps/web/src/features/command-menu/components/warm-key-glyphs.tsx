import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

import { Kbd } from "~/components/ui/kbd";

const GLYPHS_OUTSIDE_THE_APP_FONT = "⌃⌥⌘⇧↵";

export function warmKeyGlyphs(): void {
  const host = document.createElement("div");
  host.ariaHidden = "true";
  host.className = "fixed top-0 left-0 opacity-0";
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => {
    root.render(<Kbd>{GLYPHS_OUTSIDE_THE_APP_FONT}</Kbd>);
  });
  host.firstElementChild?.getBoundingClientRect();
  root.unmount();
  host.remove();
}
