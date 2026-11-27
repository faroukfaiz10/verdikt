import { RotateCcw, TriangleAlert } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { MESSAGES } from "~/lib/messages";
import type { RestoreChoice } from "~/lib/missing-worktree";

type WorktreeMissingProps = {
  choice: RestoreChoice;
  blockReason: string | null;
  onRestore: () => void;
};

export function WorktreeMissing({
  choice,
  blockReason,
  onRestore,
}: WorktreeMissingProps) {
  const blocked = blockReason !== null;
  return (
    <span className="flex items-center gap-2">
      <span className="flex items-center gap-1.5 text-warning">
        <TriangleAlert aria-hidden="true" className="size-3.5" />
        {MESSAGES["WORKTREE.MISSING_STATE"].text}
      </span>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="xs"
            variant="outline"
            aria-disabled={blocked ? true : undefined}
            onClick={() => {
              if (!blocked) {
                onRestore();
              }
            }}
          >
            <RotateCcw aria-hidden="true" />
            {choice.label}
          </Button>
        </TooltipTrigger>
        {blocked && <TooltipContent>{blockReason}</TooltipContent>}
      </Tooltip>
    </span>
  );
}
