import { Maximize2, Minimize2 } from "lucide-react";

import { ShortcutHint } from "~/components/shortcut-hint";
import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

type FullPageButtonProps = {
  full: boolean;
  onToggle: () => void;
};

export function FullPageButton({ full, onToggle }: FullPageButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost-toggle"
          size="icon-sm"
          aria-label="Full page"
          aria-pressed={full}
          className="app-no-drag shrink-0"
          onClick={onToggle}
        >
          {full ? (
            <Minimize2 aria-hidden="true" />
          ) : (
            <Maximize2 aria-hidden="true" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <span>{full ? "Back to the panel" : "Full page"}</span>
        <ShortcutHint id={full ? "close" : "show-file-full-page"} />
      </TooltipContent>
    </Tooltip>
  );
}
