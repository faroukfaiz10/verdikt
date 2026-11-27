import type { ShortcutId } from "@repo/sdk/electron-bridge";

import type { PanelSide } from "~/features/shell/lib/panel-layout";

export type PanelAction = "show" | "hide";

type PanelActionCopy = Record<PanelAction, string> & { shortcut: ShortcutId };

export const PANEL_ACTIONS: Record<PanelSide, PanelActionCopy> = {
  sidebar: {
    show: "Show sidebar",
    hide: "Hide sidebar",
    shortcut: "toggle-sidebar",
  },
  right: {
    show: "Show right panel",
    hide: "Hide right panel",
    shortcut: "toggle-right-panel",
  },
};
