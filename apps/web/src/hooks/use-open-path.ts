import { exceptionCodeOf } from "@repo/sdk/electron-client";

import { useOpenFile } from "~/api/open-in.mutations";
import { useOpenIn } from "~/api/open-in.queries";
import { useTaskList } from "~/api/task.queries";
import { notify } from "~/lib/notify";
import { describeMenu } from "~/lib/open-in-menu";

export type PathTarget = {
  path: string;
  line: number | null;
  column: number | null;
};

export type OpenPath = {
  root: string | null;
  destinationOf: (target: PathTarget) => string | undefined;
  open: (target: PathTarget) => void;
};

export type OpenInEditor = {
  name: string | undefined;
  open: (path: string) => void;
};

export function fileNameOf(path: string): string {
  return path.split("/").at(-1) ?? path;
}

export function useOpenInEditor(taskId: string): OpenInEditor {
  const openIn = useOpenIn();
  const openFile = useOpenFile();
  const name = describeMenu(openIn.data?.items ?? []).defaultEditorName;
  return {
    name: openIn.data === undefined ? undefined : name,
    open: (path) => {
      void openFile.mutateAsync({ taskId, path }).then(
        (result) => {
          if (result.outcome === "not-found") {
            notify("OPEN_IN.FILE_NOT_FOUND", { path });
            return;
          }
          notify("OPEN_IN.FILE_OPENED", {
            file: fileNameOf(path),
            name: result.name ?? name,
            target: result.shown ?? path,
          });
        },
        (error: unknown) => {
          notify(exceptionCodeOf(error) ?? "UNEXPECTED", { name });
        },
      );
    },
  };
}

export function useOpenPath(taskId: string): OpenPath {
  const root =
    useTaskList().data?.tasks.find(({ id }) => id === taskId)?.worktree?.path ??
    null;
  const editor = useOpenInEditor(taskId);
  return {
    root,
    destinationOf: () => editor.name,
    open: (target) => {
      editor.open(target.path);
    },
  };
}
