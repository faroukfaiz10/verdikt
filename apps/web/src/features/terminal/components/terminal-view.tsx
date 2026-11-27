import "@xterm/xterm/css/xterm.css";
import { use, useState } from "react";

import { LinkCard } from "~/features/terminal/components/link-card";
import { PasteConfirmDialog } from "~/features/terminal/components/paste-confirm-dialog";
import { useXterm } from "~/features/terminal/hooks/use-xterm";
import {
  TERMINAL_SURFACES,
  type TerminalSurface,
} from "~/features/terminal/lib/terminal-surface";
import type { HoveredLink } from "~/features/terminal/lib/xterm-links";
import { useTerminalHandle } from "~/features/terminal/stores/terminal";
import type { OpenPath } from "~/hooks/use-open-path";
import { cn } from "~/lib/cn";
import { MESSAGES } from "~/lib/messages";

type TerminalViewProps = {
  terminalId: string;
  label?: string;
  keep?: string;
  surface?: TerminalSurface;
  paths: OpenPath;
};

const TERMINAL_TEXT_CLASSES = "font-mono text-body";
const NOT_RESIZED = MESSAGES["TERMINAL.NOT_RESIZED"];

export const terminalFontLoaded = loadTerminalFont();

export function TerminalView({
  terminalId,
  label,
  keep,
  surface = "code",
  paths,
}: TerminalViewProps) {
  use(terminalFontLoaded);
  const handle = useTerminalHandle(terminalId);
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const {
    resizeRefused,
    hoveredLink,
    pendingPaste,
    settlePaste,
    focusTerminal,
  } = useXterm(handle, { container, keep: keep ?? null, surface, paths });
  return (
    <main
      aria-label={label}
      data-surface={surface}
      className={cn(
        "relative flex min-h-0 flex-1 flex-col gap-2",
        TERMINAL_SURFACES[surface].ground,
        TERMINAL_SURFACES[surface].inset,
      )}
    >
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={setContainer}
          className={cn("min-h-0 flex-1", TERMINAL_TEXT_CLASSES)}
        />
        <LinkCard
          link={hoveredLink}
          destination={destinationOf(hoveredLink, paths)}
        />
      </div>
      <p role="status" className="text-body-muted empty:hidden">
        {resizeRefused ? `${NOT_RESIZED.text} ${NOT_RESIZED.detail}` : ""}
      </p>
      <PasteConfirmDialog
        shown={pendingPaste?.shown}
        onSettle={settlePaste}
        onClosed={focusTerminal}
      />
    </main>
  );
}

function destinationOf(
  link: HoveredLink | undefined,
  paths: OpenPath,
): string | undefined {
  if (link?.kind === "path") {
    return paths.destinationOf(link.target);
  }
  return "your browser";
}

async function loadTerminalFont(): Promise<void> {
  const probe = document.createElement("span");
  probe.className = TERMINAL_TEXT_CLASSES;
  document.body.append(probe);
  const { fontFamily, fontSize } = getComputedStyle(probe);
  probe.remove();
  try {
    await document.fonts.load(`${fontSize} ${fontFamily}`);
  } catch {
    return undefined;
  }
  return undefined;
}
