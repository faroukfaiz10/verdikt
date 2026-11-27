import { Search } from "lucide-react";

import { ShortcutHint } from "~/components/shortcut-hint";
import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

type FindButtonProps = { pressed: boolean; onToggle: () => void };

export function FindButton({ pressed, onToggle }: FindButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost-toggle"
          size="icon-sm"
          aria-label="Find in document"
          aria-pressed={pressed}
          onClick={onToggle}
        >
          <Search aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <span>Find in document</span>
        <ShortcutHint id="find" />
      </TooltipContent>
    </Tooltip>
  );
}
