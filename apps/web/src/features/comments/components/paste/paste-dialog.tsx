import { ShortcutHint } from "~/components/shortcut-hint";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { PastePermissionAlert } from "~/features/comments/components/paste/paste-permission-alert";
import { PasteSessionList } from "~/features/comments/components/paste/paste-session-list";
import type { PasteChoice } from "~/features/comments/lib/pastable";
import { buildPasteText } from "~/features/comments/lib/paste-text";
import { useConfirm } from "~/hooks/use-confirm";
import type { PasteRequest } from "~/hooks/use-paste-request";
import { useSessionStatus } from "~/hooks/use-session-statuses";

type PasteDialogProps = {
  request: PasteRequest;
  choices: readonly PasteChoice[];
  selectedId: string | null;
  pending: boolean;
  onSelect: (sessionId: string) => void;
  onPaste: (target: { choice: PasteChoice; text: string }) => void;
  onClose: () => void;
};

type PasteContentProps = Omit<PasteDialogProps, "selectedId"> & {
  selected: PasteChoice | null;
  waiting: boolean;
};

export function PasteDialog(props: PasteDialogProps) {
  const { choices, selectedId, pending, onClose } = props;
  const selected =
    choices.find(
      ({ session, pastable }) => session.id === selectedId && pastable,
    ) ?? null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) {
          onClose();
        }
      }}
    >
      <DialogContent layout="flush" className="sm:max-w-140">
        {selected === null ? (
          <PasteContent {...props} selected={null} waiting={false} />
        ) : (
          <SelectedPasteContent {...props} selected={selected} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SelectedPasteContent(
  props: PasteDialogProps & { selected: PasteChoice },
) {
  const status = useSessionStatus(props.selected.session);
  return <PasteContent {...props} waiting={status === "needs-input"} />;
}

function subtitleOf(threads: number): string {
  return threads === 1
    ? "The quote and its comments land"
    : `${threads} open threads land`;
}

function PasteContent({
  request,
  choices,
  selected,
  waiting,
  pending,
  onSelect,
  onPaste,
  onClose,
}: PasteContentProps) {
  const text = buildPasteText(request);
  const target =
    waiting || pending || request.threads.length === 0 ? null : selected;
  const paste = (): void => {
    if (target !== null) {
      onPaste({ choice: target, text });
    }
  };
  useConfirm(paste, target !== null);
  return (
    <>
      <DialogHeader className="pb-3">
        <DialogTitle scale="dialog">
          {request.all ? "Paste all comments to agent" : "Paste to agent"}
        </DialogTitle>
        <DialogDescription scale="dialog">
          {subtitleOf(request.threads.length)} in the session's prompt. Nothing
          is sent: you press Enter yourself.
        </DialogDescription>
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-3">
          <PasteSessionList
            choices={choices}
            selectedId={selected?.session.id ?? null}
            onSelect={onSelect}
          />
          {waiting && selected !== null ? (
            <PastePermissionAlert
              taskId={selected.taskId}
              sessionId={selected.session.id}
              onGo={onClose}
            />
          ) : null}
          <div>
            <p className="mb-1.5 text-detail-muted">What will be pasted</p>
            <Card tone="code" size="list">
              <pre
                aria-label="Prompt text"
                className="max-h-58 overflow-y-auto px-3 py-2.5 font-mono text-command wrap-break-word whitespace-pre-wrap"
              >
                {text}
              </pre>
            </Card>
          </div>
        </div>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="ghost" size="sm" disabled={pending}>
            Cancel
          </Button>
        </DialogClose>
        <Button size="sm" disabled={target === null} onClick={paste}>
          Paste
          <ShortcutHint id="confirm" tone="on-primary" className="ml-0.5" />
        </Button>
      </DialogFooter>
    </>
  );
}
