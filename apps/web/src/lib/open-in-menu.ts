import type { OpenInItem } from "@repo/sdk";

export type OpenInMenu = {
  editorShortcutId: string | null;
  editorShortcutName: string | null;
  editorShortcutKind: OpenInItem["kind"] | null;
  finderShortcutId: string | null;
  defaultEditorId: string | null;
  defaultEditorName: string;
};

function isShown(item: OpenInItem): boolean {
  return item.kind === "command" || !item.hidden;
}

export function shownItems(items: readonly OpenInItem[]): OpenInItem[] {
  return items.filter((item) => isShown(item));
}

export function describeMenu(items: readonly OpenInItem[]): OpenInMenu {
  const shown = shownItems(items);
  const first = shown[0] ?? null;
  const finder =
    shown.find((item) => item.kind === "finder" && item !== first) ?? null;
  const defaultEditor =
    shown.find((item) => item.kind === "editor" || item.kind === "command") ??
    null;
  return {
    editorShortcutId: first?.id ?? null,
    editorShortcutName: first?.name ?? null,
    editorShortcutKind: first?.kind ?? null,
    finderShortcutId: finder?.id ?? null,
    defaultEditorId: defaultEditor?.id ?? null,
    defaultEditorName: defaultEditor?.name ?? "Finder",
  };
}
