import { type ReactNode, useEffect, useSyncExternalStore } from "react";

import { CommentsSlotProvider } from "~/features/reader/components/panel/comments-slot";
import type { MemberPanel } from "~/features/reader/components/panel/member-panel";
import type { Panel } from "~/features/reader/components/panel/panel";
import { useOnMemberTask } from "~/hooks/use-on-member-task";

type LoadedPanel = {
  load: () => void;
  subscribe: (listener: () => void) => () => void;
  shown: () => ReactNode;
};

function loadedPanel(load: () => Promise<ReactNode>): LoadedPanel {
  const listeners = new Set<() => void>();
  let shown: ReactNode = null;
  let loading: Promise<void> | null = null;
  function show(panel: ReactNode): void {
    shown = panel;
    for (const listener of listeners) listener();
  }
  function reportLoadFailure(error: unknown): void {
    loading = null;
    console.error("Verdikt could not load its reader.", error);
  }
  return {
    load: () => {
      loading ??= load().then(show, reportLoadFailure);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    shown: () => shown,
  };
}

function ownPanel(module: { Panel: typeof Panel }): ReactNode {
  return <module.Panel />;
}

function memberPanel(module: { MemberPanel: typeof MemberPanel }): ReactNode {
  return <module.MemberPanel />;
}

const OWN_PANEL = loadedPanel(() =>
  import("~/features/reader/components/panel/panel").then(ownPanel),
);

const MEMBER_PANEL = loadedPanel(() =>
  import("~/features/reader/components/panel/member-panel").then(memberPanel),
);

export function ReaderPanelContainer({ comments }: { comments?: ReactNode }) {
  const onMemberTask = useOnMemberTask();
  const panel = useLoadedPanel(onMemberTask ? MEMBER_PANEL : OWN_PANEL);
  return <CommentsSlotProvider value={comments}>{panel}</CommentsSlotProvider>;
}

function useLoadedPanel(panel: LoadedPanel): ReactNode {
  const shown = useSyncExternalStore(panel.subscribe, panel.shown);
  useEffect(() => {
    panel.load();
  }, [panel]);
  return shown;
}
