import { LoadingIndicator } from "~/components/loading-indicator";
import { loadedCode, loadedComponent } from "~/lib/loaded-code";

export const TERMINAL_VIEW = loadedCode(
  () =>
    import("~/features/terminal/components/terminal-view").then(
      (module) => module.TerminalView,
    ),
  "terminal",
);

export const LoadedTerminalView = loadedComponent(
  TERMINAL_VIEW,
  <LoadingIndicator />,
);
