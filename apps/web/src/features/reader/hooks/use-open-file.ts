import { useNavigate } from "@tanstack/react-router";

import { useTabOpened } from "~/components/app-shell/tab-link";
import { opensWhere } from "~/features/reader/lib/opens-where";
import type { PathTarget } from "~/features/reader/lib/reader-document";
import { useOpenInEditor } from "~/hooks/use-open-path";
import { withTab } from "~/lib/panel-search";

export type FileToOpen = {
  path: string;
  lines?: string;
  target?: PathTarget;
};

export function useOpenFile(taskId: string): (file: FileToOpen) => void {
  const navigate = useNavigate();
  const opened = useTabOpened();
  const editor = useOpenInEditor(taskId);
  return ({ path, lines, target }) => {
    if ((target ?? opensWhere(path)) === "editor") {
      editor.open(path);
      return;
    }
    void navigate({
      to: ".",
      search: (previous) =>
        withTab(previous, lines === undefined ? { path } : { path, lines }),
      replace: true,
      resetScroll: false,
    });
    opened();
  };
}
