import type { Task } from "@repo/sdk";
import { lazy, Suspense } from "react";

import { useDocumentList } from "~/api/document.queries";
import { useUncommitted } from "~/api/task.queries";
import { useArchive } from "~/hooks/use-archive";
import {
  useArchiveRequest,
  useArchiveRequestActions,
} from "~/hooks/use-archive-request";

const ArchiveConfirmDialog = lazy(() =>
  import("~/features/archive/components/archive-confirm-dialog").then(
    (module) => ({ default: module.ArchiveConfirmDialog }),
  ),
);

export function ArchiveConfirmContainer() {
  const task = useArchiveRequest();
  if (task === null) {
    return null;
  }
  return <ArchiveQuestion key={task.id} task={task} />;
}

function ArchiveQuestion({ task }: { task: Task }) {
  const { close } = useArchiveRequestActions();
  const archive = useArchive();
  const ready = task.worktree?.status === "ready";
  const documents = useDocumentList(task.id, ready).data;
  const uncommitted = useUncommitted(task.id, ready);
  return (
    <Suspense fallback={null}>
      <ArchiveConfirmDialog
        task={task}
        documents={documents?.length ?? null}
        uncommitted={uncommitted}
        onClose={close}
        onConfirm={() => {
          close();
          archive({ kind: "task", task });
        }}
      />
    </Suspense>
  );
}
