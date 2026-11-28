import { useEffect } from "react";

import { TERMINAL_VIEW } from "~/features/terminal/components/loaded-terminal-view";
import { whenIdle } from "~/lib/when-idle";

async function loadTerminal(): Promise<void> {
  void TERMINAL_VIEW.load();
  const view = await import("~/features/terminal/components/terminal-view");
  await view.terminalFontLoaded;
}

export function TerminalPreloadContainer() {
  useEffect(
    () =>
      whenIdle(() => {
        void loadTerminal().catch((error: unknown) => {
          console.info(
            "Verdikt could not load its terminal ahead of time.",
            error,
          );
        });
      }),
    [],
  );
  return null;
}
