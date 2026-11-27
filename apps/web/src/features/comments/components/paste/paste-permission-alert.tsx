import { Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";

type PastePermissionAlertProps = {
  taskId: string;
  sessionId: string;
  onGo: () => void;
};

export function PastePermissionAlert({
  taskId,
  sessionId,
  onGo,
}: PastePermissionAlertProps) {
  return (
    <Card role="alert" tone="warning" size="list" edge="border">
      <div className="flex gap-2.5 px-3 py-2.5">
        <ShieldAlert
          aria-hidden="true"
          className="mt-px size-4 shrink-0 text-warning"
        />
        <div className="min-w-0 flex-1">
          <p className="text-dialog-body-muted">
            <span className="font-medium text-foreground">
              This session is waiting on a permission.
            </span>{" "}
            Pasting now would type into Claude's permission prompt. Answer it
            first, or choose another session.
          </p>
          <div className="mt-1.5">
            <Button asChild variant="outline" size="xs">
              <Link
                to="/tasks/$taskId/sessions/$sessionId"
                params={{ taskId, sessionId }}
                onClick={onGo}
              >
                Go to the session
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
