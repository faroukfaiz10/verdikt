import {
  cleared,
  hasPanelKeys,
  keepTabPlacesOf,
  PANEL_KEYS,
  type PanelSearch,
  picked,
  RETAINED_KEYS,
} from "~/lib/panel-search";

type Arrival = {
  taskId: string | null;
  search: PanelSearch;
  cause: "enter" | "stay" | "preload";
  preload: boolean;
};

type Owner = { taskId: string; panel: PanelSearch };

let owner: Owner | null = null;

function panelOf(search: PanelSearch): PanelSearch {
  return search.tabs === undefined ? {} : picked(search, RETAINED_KEYS);
}

export function keepTabsInTheirTask(arrival: Arrival): PanelSearch | null {
  const { taskId, search } = arrival;
  if (arrival.preload || arrival.cause === "preload" || taskId === null) {
    return null;
  }
  keepTabPlacesOf(taskId);
  const kept = owner;
  if (kept !== null && kept.taskId !== taskId && hasPanelKeys(search)) {
    owner = { taskId, panel: {} };
    return { ...search, ...cleared(PANEL_KEYS) };
  }
  if (
    kept?.taskId === taskId &&
    arrival.cause === "enter" &&
    !hasPanelKeys(search) &&
    hasPanelKeys(kept.panel)
  ) {
    return { ...search, ...kept.panel };
  }
  owner = { taskId, panel: panelOf(search) };
  return null;
}

export function handPanelTo(taskId: string): boolean {
  if (owner?.taskId === taskId) {
    return true;
  }
  owner = { taskId, panel: {} };
  return false;
}
