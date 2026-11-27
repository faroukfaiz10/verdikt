import { useEffect, useEffectEvent, useRef } from "react";

import type {
  MeasuredVirtualListHandle,
  VirtualWindow,
} from "~/components/virtual-list";
import {
  type AnchorMark,
  type AnchorRange,
  DRAFT_MARK,
} from "~/features/reader/lib/anchor/paint";
import type { ReaderComments } from "~/features/reader/lib/anchor/reader-comments";
import {
  type AnchorCapture,
  type ColumnBand,
  type ColumnGeometry,
  sameBand,
  sameColumnGeometry,
} from "~/lib/comment-anchor";

type ColumnAnchorsInput = {
  handle: React.RefObject<MeasuredVirtualListHandle | null>;
  marks: readonly AnchorMark[];
  draft: AnchorCapture | null;
  firstBlockRow: number;
  rowCount: number;
  column: ReaderComments["column"];
};

type ColumnAnchors = {
  onPainted: (painted: readonly AnchorRange[]) => void;
  onWindow: (view: VirtualWindow) => void;
};

type Measured = {
  marks: readonly AnchorMark[] | null;
  draft: AnchorCapture | null;
  offsets: Map<string, number>;
  painted: readonly AnchorRange[];
};

const BAND_STEP = 400;
const NOTHING_MOUNTED: ColumnBand = { start: 0, end: 0 };

function bandOf(items: VirtualWindow["items"], rowCount: number): ColumnBand {
  const first = items[0];
  const last = items.at(-1);
  if (first === undefined || last === undefined) return NOTHING_MOUNTED;
  const start = Math.floor((first.start - BAND_STEP) / BAND_STEP) * BAND_STEP;
  if (last.index >= rowCount - 1) return { start, end: Infinity };
  const bottom = last.start + last.size + BAND_STEP;
  return { start, end: Math.ceil(bottom / BAND_STEP) * BAND_STEP };
}

function blocksOf(
  marks: readonly AnchorMark[],
  draft: AnchorCapture | null,
): Map<string, number> {
  const blocks = new Map(marks.map((mark) => [mark.id, mark.placement.block]));
  if (draft !== null) blocks.set(DRAFT_MARK, draft.placement.block);
  return blocks;
}

function blockElementOf(range: StaticRange): Element | null {
  const start =
    range.startContainer instanceof Element
      ? range.startContainer
      : range.startContainer.parentElement;
  return start?.closest("[data-block]") ?? null;
}

function offsetOf(range: StaticRange, block: Element): number {
  const live = document.createRange();
  live.setStart(range.startContainer, range.startOffset);
  live.setEnd(range.endContainer, range.endOffset);
  const first = live.getClientRects()[0] ?? live.getBoundingClientRect();
  return first.top - block.getBoundingClientRect().top;
}

function measureInto(
  measured: Measured,
  blocks: ReadonlyMap<string, number>,
): void {
  for (const { id, range } of measured.painted) {
    if (measured.offsets.has(id) || !range.startContainer.isConnected) continue;
    const block = blockElementOf(range);
    if (
      block === null ||
      Number(block.getAttribute("data-block")) !== blocks.get(id)
    )
      continue;
    measured.offsets.set(id, offsetOf(range, block));
  }
}

export function useColumnAnchors({
  handle,
  marks,
  draft,
  firstBlockRow,
  rowCount,
  column,
}: ColumnAnchorsInput): ColumnAnchors {
  const measured = useRef<Measured>({
    marks: null,
    draft: null,
    offsets: new Map(),
    painted: [],
  });
  const published = useRef<ColumnGeometry | null>(null);
  const publishedSize = useRef<number | null>(null);
  const shown = useRef<VirtualWindow | null>(null);

  const publish = () => {
    const list = handle.current;
    const view = shown.current;
    if (column === null || list === null || view === null) return;
    const { offsets } = measured.current;
    const topOf = (id: string, block: number) =>
      list.startOfIndex(firstBlockRow + block) + (offsets.get(id) ?? 0);
    const previous = published.current;
    const next: ColumnGeometry = {
      tops: new Map(
        marks.map((mark) => [mark.id, topOf(mark.id, mark.placement.block)]),
      ),
      draft: draft === null ? null : topOf(DRAFT_MARK, draft.placement.block),
      band: bandOf(view.items, rowCount),
    };
    publishedSize.current = view.totalSize;
    if (sameColumnGeometry(previous, next)) return;
    published.current = next;
    column.onGeometry(next);
  };

  const unmoved = (view: VirtualWindow) =>
    published.current !== null &&
    publishedSize.current === view.totalSize &&
    sameBand(published.current.band, bandOf(view.items, rowCount));

  const remeasure = useEffectEvent(() => {
    measured.current.offsets.clear();
    measureInto(measured.current, blocksOf(marks, draft));
    publish();
  });

  const columned = column !== null;

  useEffect(() => {
    const list = handle.current?.scrollElement() ?? null;
    if (!columned || list === null) return;
    remeasure();
    if (typeof ResizeObserver === "undefined") {
      return () => {
        published.current = null;
      };
    }
    let width = list.clientWidth;
    const observer = new ResizeObserver(() => {
      if (list.clientWidth === width) return;
      width = list.clientWidth;
      remeasure();
    });
    observer.observe(list);
    return () => {
      observer.disconnect();
      published.current = null;
    };
  }, [columned, handle]);

  return {
    onPainted: (painted) => {
      const current = measured.current;
      if (current.marks !== marks || current.draft !== draft) {
        measured.current = { marks, draft, offsets: new Map(), painted };
      } else {
        current.painted = painted;
      }
      if (column === null) return;
      measureInto(measured.current, blocksOf(marks, draft));
      publish();
    },
    onWindow: (view) => {
      shown.current = view;
      if (!unmoved(view)) publish();
    },
  };
}
