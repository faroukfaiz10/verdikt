import {
  defaultPanels,
  PANEL_BOUNDS,
  PANEL_SIDES,
  type PanelLayout,
  type PanelsLayout,
  type ReadingLayout,
} from "~/features/shell/lib/panel-layout";
import { boundWidth, READING_BOUNDS } from "~/lib/panel-search";

export type StoredPanels = PanelsLayout & { reading: ReadingLayout };

const STORAGE_KEY = "verdikt:panels";

function isPanelLayout(value: unknown): value is PanelLayout {
  if (typeof value !== "object" || value === null) return false;
  const width: unknown = Reflect.get(value, "width");
  const folded: unknown = Reflect.get(value, "folded");
  return (
    typeof width === "number" &&
    Number.isFinite(width) &&
    typeof folded === "boolean"
  );
}

function isPanelsLayout(value: unknown): value is PanelsLayout {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    PANEL_SIDES.every((side) => isPanelLayout(Reflect.get(value, side)))
  );
}

function readingOf(value: object): ReadingLayout {
  const reading: unknown = Reflect.get(value, "reading");
  const width: unknown =
    typeof reading === "object" && reading !== null
      ? Reflect.get(reading, "width")
      : null;
  return {
    width:
      typeof width === "number" && Number.isFinite(width)
        ? boundWidth(READING_BOUNDS, width)
        : READING_BOUNDS.defaultWidth,
  };
}

function defaultStoredPanels(): StoredPanels {
  return {
    ...defaultPanels(),
    reading: { width: READING_BOUNDS.defaultWidth },
  };
}

export function readPanels(): StoredPanels {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "null",
    );
    if (!isPanelsLayout(parsed)) return defaultStoredPanels();
    return {
      sidebar: {
        width: boundWidth(PANEL_BOUNDS.sidebar, parsed.sidebar.width),
        folded: parsed.sidebar.folded,
      },
      right: {
        width: boundWidth(PANEL_BOUNDS.right, parsed.right.width),
        folded: parsed.right.folded,
      },
      reading: readingOf(parsed),
    };
  } catch {
    return defaultStoredPanels();
  }
}

export function writePanels(layout: StoredPanels): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    return;
  }
}
