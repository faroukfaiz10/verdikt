import { Link } from "@tanstack/react-router";
import { Lock, Play } from "lucide-react";
import { useId } from "react";

import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

type WorkFromDocumentsProps = {
  taskId: string;
  firstName: string;
  disabledReason: string | null;
};

const LABEL = "Start a session";

export function WorkFromDocuments({
  taskId,
  firstName,
  disabledReason,
}: WorkFromDocumentsProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <Card edge="border">
        <CardContent>
          <div id={titleId} className="text-item-title">
            Start from {firstName}&apos;s documents
          </div>
          <p className="mt-1 text-row-muted">
            Starts a task of your own. Claude gets {firstName}&apos;s documents
            as read-only context, kept up to date.
          </p>
          <StartSession taskId={taskId} disabledReason={disabledReason} />
          <p className="mt-4 flex items-start gap-1.5 border-t pt-3 text-detail-muted">
            <Lock aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
            You only get the documents: {firstName}&apos;s conversations and
            code are never shared.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}

function StartSession({
  taskId,
  disabledReason,
}: Pick<WorkFromDocumentsProps, "taskId" | "disabledReason">) {
  if (disabledReason === null) {
    return (
      <Button asChild size="sm" className="mt-3 w-full">
        <Link to="/board/tasks/$taskId/new-session" params={{ taskId }}>
          <Play aria-hidden="true" />
          {LABEL}
        </Link>
      </Button>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button size="sm" className="mt-3 w-full" aria-disabled={true}>
          <Play aria-hidden="true" />
          {LABEL}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{disabledReason}</TooltipContent>
    </Tooltip>
  );
}
