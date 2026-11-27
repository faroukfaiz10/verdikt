import { ClipboardPaste } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

function keepReplyFieldOpen(event: React.MouseEvent): void {
  event.preventDefault();
}

export function PasteAction({ onPaste }: { onPaste: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost-muted"
          size="xs"
          className="-ml-0.5"
          onMouseDown={keepReplyFieldOpen}
          onClick={onPaste}
        >
          <ClipboardPaste aria-hidden="true" />
          Paste to agent
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        Paste the quote and the comments into your session&apos;s prompt,
        without sending
      </TooltipContent>
    </Tooltip>
  );
}
