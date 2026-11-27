import type { showNotice, Toaster } from "~/components/ui/sonner";
import {
  MESSAGES,
  type MessageCode,
  type MessageValues,
  messageOf,
} from "~/lib/messages";

type CodeWithAction = {
  [Code in MessageCode]: (typeof MESSAGES)[Code] extends { action: string }
    ? Code
    : never;
}[MessageCode];

type Sonner = { Toaster: typeof Toaster; showNotice: typeof showNotice };

const listeners = new Set<() => void>();
let requested = false;
let sonner: Promise<Sonner | null> | undefined;

export function toasterRequested(): boolean {
  return requested;
}

export function onToasterRequested(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function loadSonner(): Promise<Sonner | null> {
  sonner ??= import("~/components/ui/sonner").catch((error: unknown) => {
    console.error("Verdikt could not load its notices.", error);
    return null;
  });
  return sonner;
}

export function notify(code: MessageCode, values?: MessageValues): void {
  show(({ showNotice }) => showNotice(noticeOf(code, values)));
}

export function notifyUndoable(
  code: CodeWithAction,
  { detail, onUndo }: { detail: string; onUndo: () => void },
): () => void {
  return showDismissible(({ showNotice }) =>
    showNotice({
      ...MESSAGES[code],
      detail,
      blurOnAction: true,
      onAction: onUndo,
    }),
  );
}

export function notifyRetryable(
  code: CodeWithAction,
  { detail, onRetry }: { detail: string; onRetry: () => void },
): void {
  show(({ showNotice }) =>
    showNotice({
      ...MESSAGES[code],
      id: code,
      detail,
      error: true,
      onAction: onRetry,
    }),
  );
}

export function notifyWithAction(
  code: CodeWithAction,
  { values, onAction }: { values: MessageValues; onAction: () => void },
): void {
  show(({ showNotice }) => showNotice({ ...noticeOf(code, values), onAction }));
}

export function notifyDismissible(code: MessageCode): () => void {
  return showDismissible(({ showNotice }) => showNotice(messageOf(code)));
}

function showDismissible(post: (loaded: Sonner) => () => void): () => void {
  let dismiss: (() => void) | null = null;
  show((loaded) => {
    dismiss = post(loaded);
  });
  return () => {
    show(() => dismiss?.());
  };
}

export function notifySaveRefused(retry?: () => void): void {
  show(({ showNotice }) =>
    showNotice({
      ...noticeOf("CHANGE.NOT_SAVED"),
      error: true,
      onAction: retry,
    }),
  );
}

function noticeOf(code: MessageCode, values?: MessageValues) {
  return { ...messageOf(code, values), id: code };
}

function show(post: (loaded: Sonner) => unknown): void {
  if (!requested) {
    requested = true;
    for (const listener of listeners) {
      listener();
    }
  }
  void loadSonner().then((loaded) => {
    if (loaded !== null) {
      post(loaded);
    }
  });
}
