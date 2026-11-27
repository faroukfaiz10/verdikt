import { useEffect } from "react";

import { whenIdle } from "~/lib/when-idle";

async function loadTerminal(): Promise<void> {
  const view = await import("~/features/terminal/components/terminal-view");
  await view.terminalFontLoaded;
}

export function TerminalPreloadContainer() {
  useEffect(
    () =>
      whenIdle(() => {
        void loadTerminal().catch(() => null);
      }),
    [],
  );
  return null;
}
