import type { Document } from "@repo/sdk";
import { exceptionCodeOf } from "@repo/sdk/electron-client";

import { useOutsideDocumentWrites } from "~/features/reader/api/document.mutations";
import { droppedDocumentsOf } from "~/features/reader/lib/dropped-documents";
import { fileName } from "~/features/reader/lib/file-path";
import { pathOfFile } from "~/lib/dropped-file";
import { messageOf } from "~/lib/messages";
import { notify, notifyUndoable } from "~/lib/notify";

export type OutsideDocuments = {
  add: (path: string) => void;
  dismiss: (path: string) => void;
  addDropped: (files: readonly File[]) => void;
};

type OutsideDocumentsInput = {
  taskId: string;
  worktreePath: string | null;
  documents: readonly Document[] | null;
};

function refuse(path: string): (error: unknown) => void {
  return (error) => {
    notify(exceptionCodeOf(error) ?? "UNEXPECTED", { file: fileName(path) });
  };
}

export function useOutsideDocuments({
  taskId,
  worktreePath,
  documents,
}: OutsideDocumentsInput): OutsideDocuments {
  const writes = useOutsideDocumentWrites(taskId);
  const add = (path: string): void => {
    const drop = notifyUndoable("DOCUMENT.ADDED", {
      detail: messageOf("DOCUMENT.ADDED", { path }).detail ?? path,
      onUndo: () => {
        writes.undoAdd(path, { onError: refuse(path) });
      },
    });
    writes.add(
      { path, at: new Date().toISOString() },
      {
        onError: (error) => {
          drop();
          refuse(path)(error);
        },
      },
    );
  };
  return {
    add,
    dismiss: (path) => {
      writes.dismiss(path, { onError: refuse(path) });
    },
    addDropped: (files) => {
      const dropped = droppedDocumentsOf(files, { pathOfFile, worktreePath });
      if (dropped.refused) {
        notify("DOCUMENT.KIND_REFUSED");
        return;
      }
      for (const name of dropped.outside) {
        notify("DOCUMENT.NOT_IN_TASK", { file: name });
      }
      for (const path of dropped.paths) {
        if (documents?.some((document) => document.path === path) !== true) {
          add(path);
        }
      }
    },
  };
}
