import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { MeasuredVirtualListHandle } from "~/components/virtual-list";
import {
  NO_RESULT,
  useFind,
} from "~/features/reader/components/find/find-context";
import { readerEngine } from "~/features/reader/lib/engine/reader-engine";
import { foldQuery } from "~/features/reader/lib/find/match";
import {
  clearHighlights,
  type HighlightRegistry,
  pageHighlights,
  paintMatches,
} from "~/features/reader/lib/find/paint";
import {
  countAt,
  type FindTally,
  firstFrom,
  locate,
} from "~/features/reader/lib/find/tally";

type RowsSurface = {
  corpus: string;
  parts: () => readonly string[];
  keyOf: (row: number) => string;
  handle: React.RefObject<MeasuredVirtualListHandle | null>;
};

type Counted = { corpus: string; tally: FindTally };

function revealIn(container: HTMLElement, range: Range): void {
  if (typeof range.getBoundingClientRect !== "function") return;
  const target = range.getBoundingClientRect();
  const view = container.getBoundingClientRect();
  if (target.top >= view.top && target.bottom <= view.bottom) return;
  container.scrollTop += target.top - (view.top + view.height / 2);
}

export function useFindRows(surface: RowsSurface): void {
  const { active, query, move, report } = useFind();
  const { corpus } = surface;
  const [counted, setCounted] = useState<Counted | null>(null);
  const [ordinal, setOrdinal] = useState(0);
  const revealing = useRef(false);
  const handled = useRef(move.count);
  const registry = useRef<HighlightRegistry | null>(null);
  const lastAsked = useRef<{ query: string; corpus: string } | null>(null);
  const counting = foldQuery(query) !== "";
  const tally =
    active && counting && counted?.corpus === corpus ? counted.tally : null;

  const count = useEffectEvent((asked: string, held: string) => {
    if (tally === null) report({ ...NO_RESULT, pending: true });
    void readerEngine()
      .find({ corpus: held, parts: surface.parts, query: asked })
      .then((found) => {
        if (found === null) return;
        const first =
          found.total === 0
            ? 0
            : firstFrom(found, surface.handle.current?.firstIndex() ?? 0);
        const again =
          lastAsked.current?.query === asked &&
          lastAsked.current.corpus === held;
        lastAsked.current = { query: asked, corpus: held };
        revealing.current = true;
        setCounted({ corpus: held, tally: found });
        setOrdinal((at) => (again && at < found.total ? at : first));
      });
  });

  const idle = useEffectEvent(() => {
    report(NO_RESULT);
  });

  useEffect(() => {
    if (active && counting) count(query, corpus);
    else idle();
  }, [active, counting, query, corpus]);

  const step = useEffectEvent((direction: 1 | -1) => {
    if (tally === null || tally.total === 0) return;
    revealing.current = true;
    setOrdinal((at) => (at + direction + tally.total) % tally.total);
  });

  useEffect(() => {
    if (move.count === handled.current) return;
    handled.current = move.count;
    step(move.step);
  }, [move.count, move.step]);

  const settle = useEffectEvent((held: FindTally | null, shown: number) => {
    if (held === null) return;
    report({
      current: held.total === 0 ? 0 : shown + 1,
      total: held.total,
      pending: false,
    });
    if (held.total > 0 && revealing.current) {
      surface.handle.current?.scrollToKey(
        surface.keyOf(locate(held, shown).row),
        { align: "center" },
      );
    }
  });

  useLayoutEffect(() => {
    settle(tally, ordinal);
  }, [tally, ordinal]);

  const paint = useEffectEvent((shown: number) => {
    if (registry.current === null) registry.current = pageHighlights();
    const highlights = registry.current;
    const container = surface.handle.current?.scrollElement() ?? null;
    if (highlights === null || container === null) return;
    if (tally === null) {
      clearHighlights(highlights);
      return;
    }
    const rows = [
      ...container.querySelectorAll<HTMLElement>("[data-index]"),
    ].flatMap((element) => {
      const row = Number(element.dataset.index);
      const limit = countAt(tally, row);
      return limit === 0 ? [] : [{ row, element, limit }];
    });
    const range = paintMatches({
      rows,
      query,
      current: tally.total === 0 ? null : locate(tally, shown),
      registry: highlights,
    });
    if (range !== null && revealing.current) {
      revealing.current = false;
      revealIn(container, range);
    }
  });

  const container = useEffectEvent(
    () => surface.handle.current?.scrollElement() ?? null,
  );

  useEffect(() => {
    paint(ordinal);
    const list = tally === null ? null : container();
    if (list === null) return;
    let frame = 0;
    const observer = new MutationObserver(() => {
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint(ordinal);
      });
    });
    observer.observe(list, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [tally, ordinal]);

  useEffect(
    () => () => {
      if (registry.current !== null) clearHighlights(registry.current);
    },
    [],
  );
}
