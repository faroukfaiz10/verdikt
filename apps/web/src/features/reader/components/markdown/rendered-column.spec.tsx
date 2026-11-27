import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

import type {
  MeasuredVirtualListHandle,
  VirtualWindow,
} from "~/components/virtual-list";
import { useColumnAnchors } from "~/features/reader/hooks/use-column-anchors";
import type { QuoteAnchor } from "~/features/reader/lib/anchor/quote-anchor";
import type { ReaderComments } from "~/features/reader/lib/anchor/reader-comments";
import { createEngineHandler } from "~/features/reader/lib/engine/engine-handler";
import type { EngineRequest } from "~/features/reader/lib/engine/engine-protocol";
import type {
  ReaderDocument,
  ReaderLinks,
} from "~/features/reader/lib/reader-document";
import type { ColumnGeometry } from "~/lib/comment-anchor";

const NOTES = `# Plan

## Window

The window is short.

- first item
- second item

## Code

\`\`\`ts
const x = 1;
\`\`\`
`;

const THREADS: ReaderComments["threads"] = [
  { id: "window", anchor: anchorOf("block", "The window") },
  { id: "short", anchor: anchorOf("block", "is short") },
  { id: "item", anchor: anchorOf("list-item", "second item") },
  { id: "code", anchor: anchorOf("code", "const x = 1;") },
];

const LINKS: ReaderLinks = {
  resolvePaths: () => Promise.resolve(new Map()),
  onOpenPath: () => undefined,
  onOpenLink: () => undefined,
  editorName: "Zed",
};

const SECOND_LINE = 18;

type Column = NonNullable<ReaderComments["column"]>;

const workers: FakeWorker[] = [];
const painted = new Map<string, FakeHighlight>();
const pointed: { ranges: readonly AbstractRange[] } = { ranges: [] };
const resized: ResizeObserverCallback[] = [];

class FakeWorker extends EventTarget {
  public readonly received: EngineRequest[] = [];
  private readonly handle = createEngineHandler();

  public constructor() {
    super();
    workers.push(this);
  }

  public postMessage(request: EngineRequest): void {
    this.received.push(request);
    void this.handle(request).then((reply) => {
      this.dispatchEvent(new MessageEvent("message", { data: reply.response }));
    });
  }

  public terminate(): void {
    workers.splice(workers.indexOf(this), 1);
  }
}

class FakeHighlight {
  public priority = 0;
  public readonly ranges: readonly AbstractRange[];

  public constructor(...ranges: AbstractRange[]) {
    this.ranges = ranges;
  }
}

class RecordingResizeObserver implements ResizeObserver {
  public constructor(callback: ResizeObserverCallback) {
    resized.push(callback);
  }

  public observe(): void {}

  public unobserve(): void {}

  public disconnect(): void {}
}

class PointedHighlights extends Map<string, FakeHighlight> {
  public override set(name: string, highlight: FakeHighlight): this {
    painted.set(name, highlight);
    return super.set(name, highlight);
  }

  public override delete(name: string): boolean {
    painted.delete(name);
    return super.delete(name);
  }

  public highlightsFromPoint(): readonly {
    ranges: readonly AbstractRange[];
  }[] {
    return pointed.ranges.length === 0 ? [] : [{ ranges: pointed.ranges }];
  }
}

function anchorOf(unit: QuoteAnchor["unit"], exact: string): QuoteAnchor {
  return { unit, exact, prefix: null, suffix: null };
}

function textOf(range: AbstractRange): string {
  const live = document.createRange();
  live.setStart(range.startContainer, range.startOffset);
  live.setEnd(range.endContainer, range.endOffset);
  return live.toString();
}

function columnOf({
  onHost = () => undefined,
  onGeometry = () => undefined,
}: Partial<Column> = {}): Column {
  return { onHost, onGeometry };
}

function commentsOf({
  selected = null,
  onSelect = () => undefined,
  onHost = () => undefined,
  onEnd = () => undefined,
  column = null,
}: {
  selected?: string | null;
  onSelect?: (threadId: string | null) => void;
  onHost?: (under: HTMLElement | null) => void;
  onEnd?: (end: HTMLElement | null) => void;
  column?: ReaderComments["column"];
}): ReaderComments {
  return {
    threads: THREADS,
    selected,
    draft: null,
    sent: null,
    onSelect,
    onHost,
    outdated: true,
    onEnd,
    selectedOutdated: false,
    column,
    onAnchored: () => undefined,
    onPlaced: () => undefined,
    onCapture: null,
  };
}

async function readerOf() {
  vi.resetModules();
  const { MarkdownReader } =
    await import("~/features/reader/components/markdown-reader");
  const document: ReaderDocument = {
    id: "t1/notes.md",
    name: "notes.md",
    path: "notes.md",
    text: NOTES,
    fingerprint: `notes.md@${NOTES.length}`,
  };
  return (comments: ReaderComments) => (
    <MarkdownReader
      document={document}
      view="rendered"
      lines={null}
      initialAnchor={null}
      onAnchorChange={() => undefined}
      links={LINKS}
      comments={comments}
    />
  );
}

function readerWidth(width: number): void {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
}

async function paintedPassages(): Promise<void> {
  await waitFor(() => {
    expect((painted.get("reader-comment")?.ranges ?? []).map(textOf)).toContain(
      "second item",
    );
  });
}

beforeAll(async () => {
  await import("~/features/reader/components/markdown-reader");
}, 60_000);

beforeEach(() => {
  workers.length = 0;
  painted.clear();
  pointed.ranges = [];
  resized.length = 0;
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("CSS", { highlights: new PointedHighlights() });
  vi.stubGlobal("Highlight", FakeHighlight);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
  readerWidth(900);
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value(this: Range) {
      const top = this.toString() === "is short" ? SECOND_LINE : 0;
      return [DOMRect.fromRect({ x: 0, y: top, width: 40, height: 16 })];
    },
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.dataset.index === undefined ? 800 : 20;
    },
  );
});

afterEach(() => {
  Reflect.deleteProperty(Range.prototype, "getClientRects");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("publishes the column host beside the text, and takes it back when the column goes", async () => {
  const reader = await readerOf();
  const onHost = vi.fn<(host: HTMLElement | null) => void>();
  const view = render(reader(commentsOf({ column: columnOf({ onHost }) })));

  await waitFor(() => {
    expect(onHost).toHaveBeenLastCalledWith(expect.any(HTMLElement));
  });
  const host = onHost.mock.lastCall?.[0] ?? null;
  expect(host).toHaveAttribute("data-comment-host");
  expect(host).toHaveAttribute("data-find-skip");
  expect(host).toHaveClass("w-comment-column");
  expect(screen.getByRole("document", { name: "notes.md" })).toContainElement(
    host,
  );

  view.rerender(reader(commentsOf({})));

  await waitFor(() => {
    expect(onHost.mock.lastCall?.[0]).toBeNull();
  });
  expect(host).not.toBeInTheDocument();
});

it("leaves no counter, no host under a block and no outdated row in the text", async () => {
  const reader = await readerOf();
  const onHost = vi.fn<(under: HTMLElement | null) => void>();
  const onEnd = vi.fn<(end: HTMLElement | null) => void>();
  render(
    reader(
      commentsOf({ selected: "window", onHost, onEnd, column: columnOf() }),
    ),
  );
  await paintedPassages();

  expect(
    screen.queryByRole("button", { name: /comments? on this passage/ }),
  ).not.toBeInTheDocument();
  expect(onHost).not.toHaveBeenCalledWith(expect.any(HTMLElement));
  expect(onEnd).not.toHaveBeenCalledWith(expect.any(HTMLElement));
});

it("gives each thread the top of its passage, and says nothing when nothing moved", async () => {
  const reader = await readerOf();
  const onGeometry = vi.fn<(geometry: ColumnGeometry) => void>();
  const comments = commentsOf({ column: columnOf({ onGeometry }) });
  const view = render(reader(comments));

  await waitFor(() => {
    expect(
      [...(onGeometry.mock.lastCall?.[0].tops.keys() ?? [])].toSorted(),
    ).toEqual(["code", "item", "short", "window"]);
  });
  const { tops, draft } = onGeometry.mock.lastCall?.[0] ?? {
    tops: new Map<string, number>(),
    draft: null,
  };
  expect(draft).toBeNull();
  expect(onGeometry.mock.lastCall?.[0].band.end).toBe(Infinity);
  expect(tops.get("short")).toBe((tops.get("window") ?? 0) + SECOND_LINE);
  expect(tops.get("item")).toBeGreaterThan(tops.get("window") ?? 0);
  expect(tops.get("code")).toBeGreaterThan(tops.get("item") ?? 0);
  const calls = onGeometry.mock.calls.length;

  view.rerender(reader(comments));
  fireEvent.scroll(screen.getByRole("document", { name: "notes.md" }));

  expect(onGeometry).toHaveBeenCalledTimes(calls);
});

it("measures the passages again when the text changes width, and only then", async () => {
  vi.stubGlobal("ResizeObserver", RecordingResizeObserver);
  const reader = await readerOf();
  const onGeometry = vi.fn<(geometry: ColumnGeometry) => void>();
  render(reader(commentsOf({ column: columnOf({ onGeometry }) })));
  await waitFor(() => {
    expect(onGeometry.mock.lastCall?.[0].tops.has("short")).toBe(true);
  });
  const observer = new RecordingResizeObserver(() => undefined);
  const resize = () => {
    act(() => {
      for (const callback of resized) {
        callback([], observer);
      }
    });
  };
  const topOfShort = () => {
    const { tops } = onGeometry.mock.lastCall?.[0] ?? { tops: new Map() };
    return (tops.get("short") ?? 0) - (tops.get("window") ?? 0);
  };
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value(this: Range) {
      const top = this.toString() === "is short" ? 2 * SECOND_LINE : 0;
      return [DOMRect.fromRect({ x: 0, y: top, width: 40, height: 16 })];
    },
  });

  resize();
  expect(topOfShort()).toBe(SECOND_LINE);

  readerWidth(700);
  resize();
  expect(topOfShort()).toBe(2 * SECOND_LINE);
});

it("closes the open thread on a click beside the passages, and leaves the column's clicks alone", async () => {
  const reader = await readerOf();
  const onSelect = vi.fn<(threadId: string | null) => void>();
  const onHost = vi.fn<(host: HTMLElement | null) => void>();
  render(
    reader(
      commentsOf({
        selected: "window",
        onSelect,
        column: columnOf({ onHost }),
      }),
    ),
  );
  await paintedPassages();
  const host = onHost.mock.lastCall?.[0] ?? null;
  if (host === null) throw new Error("no column host");

  fireEvent.click(host);
  expect(onSelect).not.toHaveBeenCalled();

  fireEvent.click(screen.getByText("first item"));
  expect(onSelect).toHaveBeenLastCalledWith(null);

  pointed.ranges = (painted.get("reader-comment")?.ranges ?? []).filter(
    (range) => textOf(range) === "second item",
  );
  fireEvent.click(screen.getByText(/^second item/));
  expect(onSelect).toHaveBeenLastCalledWith("item");
});

it("keeps the open thread on a click beside the passages without the column", async () => {
  const reader = await readerOf();
  const onSelect = vi.fn<(threadId: string | null) => void>();
  render(reader(commentsOf({ selected: "window", onSelect })));
  await paintedPassages();

  fireEvent.click(screen.getByText("first item"));

  expect(onSelect).not.toHaveBeenCalled();
});

it.each([
  { width: 867, column: false, rail: true },
  { width: 868, column: false, rail: false },
  { width: 900, column: false, rail: false },
  { width: 900, column: true, rail: true },
  { width: 1167, column: true, rail: true },
  { width: 1168, column: true, rail: false },
])(
  "at $width px with the column $column, draws the outline as a rail: $rail",
  async ({ width, column, rail }) => {
    readerWidth(width);
    const reader = await readerOf();
    render(reader(commentsOf({ column: column ? columnOf() : null })));

    await screen.findByRole("navigation", { name: "Table of contents" });
    expect(
      screen.queryByRole("button", { name: "Table of contents" }) !== null,
    ).toBe(rail);
  },
);

const ROW = 100;
const ROWS = 100;

const MARK_ROW = 50;

type BandedProps = {
  rowCount: number;
  column: ReaderComments["column"];
};

function windowOf(first: number, last: number): VirtualWindow {
  return {
    scrollOffset: first * ROW,
    byUser: true,
    atEnd: false,
    totalSize: ROWS * ROW,
    items: Array.from({ length: last - first + 1 }, (_, offset) => ({
      index: first + offset,
      start: (first + offset) * ROW,
      size: ROW,
    })),
  };
}

function bandedAnchors({ columned = true }: { columned?: boolean } = {}) {
  const onGeometry = vi.fn<(geometry: ColumnGeometry) => void>();
  const startOfIndex = vi.fn((index: number) => index * ROW);
  const handle: MeasuredVirtualListHandle = {
    scrollToKey: () => undefined,
    scrollToTop: () => undefined,
    startOfKey: () => 0,
    startOfIndex,
    firstIndex: () => 0,
    scrollElement: () => null,
  };
  const marks = [
    {
      id: "m",
      exact: "passage",
      placement: { block: MARK_ROW, unit: 0, start: 0, end: 7 },
    },
  ];
  const column = columnOf({ onGeometry });
  const { result, rerender } = renderHook(
    ({ rowCount, column: shown }: BandedProps) =>
      useColumnAnchors({
        handle: { current: handle },
        marks,
        draft: null,
        firstBlockRow: 0,
        rowCount,
        column: shown,
      }),
    {
      initialProps: { rowCount: ROWS, column: columned ? column : null },
    },
  );
  const band = () => onGeometry.mock.lastCall?.[0].band;
  const markTop = () => onGeometry.mock.lastCall?.[0].tops.get("m");
  const change = (props: Partial<BandedProps>) => {
    rerender({ rowCount: ROWS, column, ...props });
  };
  return { result, onGeometry, band, markTop, startOfIndex, change };
}

it("publishes the mounted rows widened by 400 px and rounded to 400 px", () => {
  const { result, band } = bandedAnchors();

  result.current.onWindow(windowOf(10, 20));

  expect(band()).toEqual({ start: 400, end: 2800 });
});

it("keeps the band, and says nothing, for a scroll shorter than its rounding", () => {
  const { result, onGeometry, band } = bandedAnchors();
  result.current.onWindow(windowOf(10, 20));
  const calls = onGeometry.mock.calls.length;

  result.current.onWindow(windowOf(11, 21));
  result.current.onWindow(windowOf(11, 21));

  expect(onGeometry).toHaveBeenCalledTimes(calls);
  expect(band()).toEqual({ start: 400, end: 2800 });

  result.current.onWindow(windowOf(14, 24));

  expect(band()).toEqual({ start: 800, end: 3200 });
});

it("leaves the band without an end once the last row is mounted", () => {
  const { result, band } = bandedAnchors();

  result.current.onWindow(windowOf(90, ROWS - 1));

  expect(band()).toEqual({ start: 8400, end: Infinity });
});

it("publishes an empty band while no row is mounted", () => {
  const { result, band } = bandedAnchors();

  result.current.onWindow({ ...windowOf(0, 0), items: [] });

  expect(band()).toEqual({ start: 0, end: 0 });
});

it("computes nothing on a scroll frame that moves neither the band nor a row", () => {
  const { result, startOfIndex } = bandedAnchors();
  result.current.onWindow(windowOf(10, 20));
  startOfIndex.mockClear();

  result.current.onWindow(windowOf(11, 21));

  expect(startOfIndex).not.toHaveBeenCalled();
});

it("republishes the tops when a row is re-measured inside the same band", () => {
  const { result, startOfIndex, markTop, band } = bandedAnchors();
  result.current.onWindow(windowOf(10, 20));
  expect(markTop()).toBe(5000);

  startOfIndex.mockImplementation((index) => index * ROW + 20);
  result.current.onWindow({ ...windowOf(10, 20), totalSize: ROWS * ROW + 20 });

  expect(markTop()).toBe(5020);
  expect(band()).toEqual({ start: 400, end: 2800 });
});

it("bounds the band again when rows are added below the last one", () => {
  const { result, band, change } = bandedAnchors();
  result.current.onWindow(windowOf(90, ROWS - 1));
  expect(band()?.end).toBe(Infinity);

  change({ rowCount: 2 * ROWS });
  result.current.onPainted([]);

  expect(band()).toEqual({ start: 8400, end: 10400 });
});

it("publishes the band of the window seen before the column opened", () => {
  const { result, onGeometry, band, change } = bandedAnchors({
    columned: false,
  });
  result.current.onWindow(windowOf(10, 20));

  change({});
  result.current.onPainted([]);

  expect(onGeometry).toHaveBeenCalled();
  expect(band()).toEqual({ start: 400, end: 2800 });
});

it("publishes no band before the list has shown a window", () => {
  const { result, onGeometry } = bandedAnchors();

  result.current.onPainted([]);

  expect(onGeometry).not.toHaveBeenCalled();
});
