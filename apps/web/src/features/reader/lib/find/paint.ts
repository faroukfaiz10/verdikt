import {
  type Bounds,
  boundsOf,
  textOf,
} from "~/features/reader/lib/anchor/visible-text";
import {
  foldQuery,
  foldText,
  matchStarts,
} from "~/features/reader/lib/find/match";

const FIND_HIGHLIGHT = "reader-find";
const FIND_CURRENT_HIGHLIGHT = "reader-find-current";
const ABOVE = new Set([FIND_HIGHLIGHT, FIND_CURRENT_HIGHLIGHT]);

export type HighlightRegistry = {
  set(name: string, ranges: readonly AbstractRange[]): void;
  clear(name: string): void;
};

type PaintedRow = { row: number; element: Element; limit: number };

type PaintInput = {
  rows: Iterable<PaintedRow>;
  query: string;
  current: { row: number; occurrence: number } | null;
  registry: HighlightRegistry;
};

function staticRange({ start, end }: Bounds): StaticRange {
  return new StaticRange({
    startContainer: start.node,
    startOffset: start.offset,
    endContainer: end.node,
    endOffset: end.offset,
  });
}

function liveRange({ start, end }: Bounds): Range {
  const range = new Range();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);
  return range;
}

export function paintMatches({
  rows,
  query,
  current,
  registry,
}: PaintInput): Range | null {
  const folded = foldQuery(query);
  const others: AbstractRange[] = [];
  const marked: AbstractRange[] = [];
  let shown: Range | null = null;
  if (folded !== "") {
    for (const { row, element, limit } of rows) {
      const { text, segments } = textOf(element);
      const starts = matchStarts(foldText(text), folded).slice(0, limit);
      for (const [occurrence, start] of starts.entries()) {
        const bounds = boundsOf(segments, { start, length: folded.length });
        if (bounds === null) continue;
        if (current?.row === row && current.occurrence === occurrence) {
          shown = liveRange(bounds);
          marked.push(staticRange(bounds));
        } else {
          others.push(staticRange(bounds));
        }
      }
    }
  }
  if (others.length === 0) registry.clear(FIND_HIGHLIGHT);
  else registry.set(FIND_HIGHLIGHT, others);
  if (marked.length === 0) registry.clear(FIND_CURRENT_HIGHLIGHT);
  else registry.set(FIND_CURRENT_HIGHLIGHT, marked);
  return shown;
}

export function clearHighlights(registry: HighlightRegistry): void {
  registry.clear(FIND_HIGHLIGHT);
  registry.clear(FIND_CURRENT_HIGHLIGHT);
}

export function pageHighlights(): HighlightRegistry | null {
  if (typeof CSS === "undefined" || !("highlights" in CSS)) return null;
  const registry = CSS.highlights;
  return {
    set: (name, ranges) => {
      const highlight = new Highlight(...ranges);
      if (ABOVE.has(name)) highlight.priority = 1;
      registry.set(name, highlight);
    },
    clear: (name) => {
      registry.delete(name);
    },
  };
}
