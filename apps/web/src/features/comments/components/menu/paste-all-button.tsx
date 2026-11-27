import { ClipboardPaste } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

export function PasteAllButton({ onPasteAll }: { onPasteAll: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost-muted"
          size="xs"
          className="ml-auto"
          onClick={onPasteAll}
        >
          <ClipboardPaste aria-hidden="true" />
          Paste all comments to agent
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        Paste every open thread into your session&apos;s prompt, without sending
      </TooltipContent>
    </Tooltip>
  );
}
