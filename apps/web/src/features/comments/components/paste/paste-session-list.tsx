import type { Session } from "@repo/sdk";

import { StatusGlyph } from "~/components/status-glyph";
import { Label } from "~/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import type { PasteChoice } from "~/features/comments/lib/pastable";
import { useSessionStatus } from "~/hooks/use-session-statuses";
import { cn } from "~/lib/cn";

type PasteSessionListProps = {
  choices: readonly PasteChoice[];
  selectedId: string | null;
  onSelect: (sessionId: string) => void;
};

export function PasteSessionList({
  choices,
  selectedId,
  onSelect,
}: PasteSessionListProps) {
  return (
    <div>
      <p className="mb-1.5 text-detail-muted">Paste into</p>
      {choices.length === 0 ? (
        <p className="overflow-hidden rounded-lg border p-3 text-dialog-body-muted">
          No session to paste into.
        </p>
      ) : (
        <RadioGroup
          aria-label="Session"
          value={selectedId ?? ""}
          onValueChange={onSelect}
        >
          <div className="overflow-hidden rounded-lg border">
            {choices.map((choice) => (
              <PasteSessionRow key={choice.session.id} choice={choice} />
            ))}
          </div>
        </RadioGroup>
      )}
    </div>
  );
}

function PasteSessionRow({ choice }: { choice: PasteChoice }) {
  const { session, taskTitle } = choice;
  const off = !choice.pastable;
  const id = `paste-session-${session.id}`;
  return (
    <div
      className={cn(
        "flex h-9 items-center gap-2.5 border-b px-3 last:border-b-0 has-data-[state=checked]:bg-accent/70",
        !off && "hover:bg-accent/60",
      )}
    >
      <RadioGroupItem id={id} value={session.id} disabled={off} />
      <Label htmlFor={id} className="h-full min-w-0 flex-1">
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            off ? "text-intro-muted" : "text-item",
          )}
        >
          {session.title}
          {taskTitle !== null && (
            <span className="text-detail-muted">{` · ${taskTitle}`}</span>
          )}
        </span>
        {off ? (
          <span className="text-detail-muted">Off</span>
        ) : (
          <PasteSessionStatus session={session} />
        )}
      </Label>
    </div>
  );
}

function PasteSessionStatus({ session }: { session: Session }) {
  const status = useSessionStatus(session);
  if (status === "needs-input") {
    return (
      <span className="flex items-center gap-1.5 text-detail-muted">
        Waiting on a permission
        <StatusGlyph status={status} />
      </span>
    );
  }
  return <StatusGlyph status={status} />;
}
