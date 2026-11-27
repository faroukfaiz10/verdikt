import { Columns2 } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

type CommentColumnButtonProps = { pressed: boolean; onToggle: () => void };

export function CommentColumnButton({
  pressed,
  onToggle,
}: CommentColumnButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost-toggle"
          size="icon-sm"
          aria-label="Comment column"
          aria-pressed={pressed}
          onClick={onToggle}
        >
          <Columns2 aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {pressed
          ? "Show comments on the document"
          : "Show comments in a column"}
      </TooltipContent>
    </Tooltip>
  );
}
