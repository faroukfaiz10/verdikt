import { MessageSquare } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { formatCount } from "~/lib/count";

export function OpenCommentCount({ count }: { count: number }) {
  if (count <= 0) {
    return null;
  }
  const label = `${formatCount(count)} ${count === 1 ? "open comment" : "open comments"}`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={label}
          className="flex shrink-0 items-center gap-1 text-detail-muted tabular-nums"
        >
          <MessageSquare aria-hidden="true" className="size-3" />
          {formatCount(count)}
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
