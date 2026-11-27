import { ChevronDown, MessageSquare } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

type CommentsButtonProps = {
  count: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHost: (host: HTMLElement | null) => void;
};

function keepFocus(event: Event): void {
  event.preventDefault();
}

export function CommentsButton({
  count,
  open,
  onOpenChange,
  onHost,
}: CommentsButtonProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="ghost-muted"
              size="sm"
              aria-label={`Comments, ${count} open`}
              className="app-no-drag ml-0.5"
            >
              <MessageSquare aria-hidden="true" />
              {count > 0 ? count : null}
              <ChevronDown aria-hidden="true" className="-ml-0.5 size-3" />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Comments</TooltipContent>
      </Tooltip>
      <PopoverContent
        ref={onHost}
        size="comments"
        align="end"
        sideOffset={6}
        aria-label="Comments"
        data-comment-host=""
        onOpenAutoFocus={keepFocus}
        onCloseAutoFocus={keepFocus}
      />
    </Popover>
  );
}
