import { Link } from "@tanstack/react-router";

import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

type NewConversationLinkProps = {
  taskId: string;
  disabledReason: string | null;
};

const LABEL = "Start new conversation";

export function NewConversationLink({
  taskId,
  disabledReason,
}: NewConversationLinkProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {disabledReason === null ? (
          <Button asChild size="sm" variant="ghost">
            <Link to="/tasks/$taskId/new-session" params={{ taskId }}>
              {LABEL}
            </Link>
          </Button>
        ) : (
          <Button size="sm" variant="ghost" aria-disabled={true}>
            {LABEL}
          </Button>
        )}
      </TooltipTrigger>
      <TooltipContent>{disabledReason ?? "New session"}</TooltipContent>
    </Tooltip>
  );
}
