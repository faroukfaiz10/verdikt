import { Activity, useEffect, useSyncExternalStore } from "react";

import type { DocumentListing } from "~/features/reader/components/header/reader-header";
import type { TabReader } from "~/features/reader/components/panel/tab-reader";
import type { PanelActions } from "~/features/reader/hooks/use-panel-actions";
import {
  shownPlace,
  type PanelState,
} from "~/features/reader/hooks/use-panel-state";
import { warmReaderEngine } from "~/features/reader/lib/engine/reader-engine";
import type {
  ReaderLinks,
  ReaderSource,
} from "~/features/reader/lib/reader-document";
import { recalledTab } from "~/lib/panel-search";

type TabStackProps = {
  state: PanelState & { taskId: string };
  source: ReaderSource;
  listings: ReadonlyMap<string, DocumentListing> | null;
  onAddDocument?: (path: string) => void;
  focusOnShow: string | null;
  links: ReaderLinks;
  actions: PanelActions;
};

type TabReaderModule = { TabReader: typeof TabReader };

const loadedListeners = new Set<() => void>();
let loaded: TabReaderModule | null = null;
let loading: Promise<void> | null = null;

function showLoaded(module: TabReaderModule): void {
  loaded = module;
  for (const listener of loadedListeners) listener();
}

function reportLoadFailure(error: unknown): void {
  loading = null;
  console.error("Verdikt could not load its reader.", error);
}

function loadTabReader(): void {
  loading ??= import("~/features/reader/components/panel/tab-reader").then(
    showLoaded,
    reportLoadFailure,
  );
}

function subscribeToLoaded(listener: () => void): () => void {
  loadedListeners.add(listener);
  return () => {
    loadedListeners.delete(listener);
  };
}

function loadedTabReader(): TabReaderModule | null {
  return loaded;
}

export function warmTabReader(): void {
  loadTabReader();
  warmReaderEngine();
}

function useTabReader(): typeof TabReader | null {
  const module = useSyncExternalStore(subscribeToLoaded, loadedTabReader);
  useEffect(() => {
    if (module === null) warmTabReader();
  }, [module]);
  return module?.TabReader ?? null;
}

export function TabStack({
  state,
  source,
  listings,
  onAddDocument,
  focusOnShow,
  links,
  actions,
}: TabStackProps) {
  const { taskId, tabs, doc } = state;
  const Reader = useTabReader();
  if (Reader === null) return null;
  return (
    <>
      {tabs.map((path) => {
        const shown = path === doc;
        return (
          <Activity key={path} mode={shown ? "visible" : "hidden"}>
            <Reader
              taskId={taskId}
              path={path}
              source={source}
              listing={
                listings === null ? null : (listings.get(path) ?? "worktree")
              }
              onAddDocument={onAddDocument}
              shown={shown}
              focusOnShow={path === focusOnShow}
              place={shownPlace(shown ? state.place : recalledTab(path))}
              links={links}
              actions={actions}
              column={state.column}
            />
          </Activity>
        );
      })}
    </>
  );
}
