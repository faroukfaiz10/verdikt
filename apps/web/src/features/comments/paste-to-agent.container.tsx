import type { Task } from "@repo/sdk";
import { exceptionCodeOf } from "@repo/sdk/electron-client";
import { useNavigate, useParams } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";

import { usePasteToSession } from "~/api/session.mutations";
import { useTaskList } from "~/api/task.queries";
import {
  type PasteChoice,
  pasteChoicesOf,
} from "~/features/comments/lib/pastable";
import {
  type PasteRequest,
  usePasteRequest,
  usePasteRequestActions,
} from "~/hooks/use-paste-request";
import { notify } from "~/lib/notify";

const NO_TASKS: readonly Task[] = [];

const PasteDialog = lazy(() =>
  import("~/features/comments/components/paste/paste-dialog").then(
    (module) => ({ default: module.PasteDialog }),
  ),
);

export function PasteToAgentContainer() {
  const request = usePasteRequest();
  if (request === null) {
    return null;
  }
  return <PasteToAgent request={request} />;
}

function firstChoiceOf(
  choices: readonly PasteChoice[],
  shownId: string | null,
): string | null {
  const on = choices.filter(({ pastable }) => pastable);
  return (
    (on.find(({ session }) => session.id === shownId) ?? on[0])?.session.id ??
    null
  );
}

function PasteToAgent({ request }: { request: PasteRequest }) {
  const { close } = usePasteRequestActions();
  const navigate = useNavigate();
  const shownId = useParams({
    strict: false,
    select: (params) => params.sessionId ?? null,
  });
  const choices = pasteChoicesOf(
    useTaskList().data?.tasks ?? NO_TASKS,
    request,
  );
  const [chosen, setChosen] = useState<{
    request: PasteRequest;
    sessionId: string;
  } | null>(null);
  const paste = usePasteToSession();
  const selectedId =
    chosen?.request === request
      ? chosen.sessionId
      : firstChoiceOf(choices, shownId);

  return (
    <Suspense fallback={null}>
      <PasteDialog
        request={request}
        choices={choices}
        selectedId={selectedId}
        pending={paste.isPending}
        onSelect={(sessionId) => {
          setChosen({ request, sessionId });
        }}
        onPaste={({ choice, text }) => {
          const { session, taskId } = choice;
          paste.mutate(
            { sessionId: session.id, text },
            {
              onSuccess: () => {
                void navigate({
                  to: "/tasks/$taskId/sessions/$sessionId",
                  params: { taskId, sessionId: session.id },
                });
                close();
                notify("SESSION.PASTED", { name: session.title });
              },
              onError: (error) => {
                notify(exceptionCodeOf(error) ?? "SESSION.NOT_PASTED");
              },
            },
          );
        }}
        onClose={close}
      />
    </Suspense>
  );
}
