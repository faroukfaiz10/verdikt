import { useLayoutEffect, useRef } from "react";

import type { MeasuredVirtualListHandle } from "~/components/virtual-list";
import { OUTDATED_ROW_KEY } from "~/features/reader/lib/reading/block-key";

type ThreadReveal = {
  list: React.RefObject<MeasuredVirtualListHandle | null>;
  root: HTMLElement | null;
  selected: string | null;
  target: string | null;
};

type Bounds = { top: number; bottom: number };

type CardReveal = { root: HTMLElement; scroller: HTMLElement; thread: string };

type PendingReveal = { thread: string; stop: () => void };

const ZONE_TOP = 40;
const ZONE_BOTTOM = 160;
const USER_SCROLL_INTENTS = ["wheel", "pointerdown", "keydown"] as const;

function inRevealZone(target: Bounds, view: Bounds): boolean {
  return (
    target.bottom > view.top + ZONE_TOP &&
    target.top < view.bottom - ZONE_BOTTOM
  );
}

function nearestShift(target: Bounds, view: Bounds): number {
  if (target.top < view.top) return target.top - view.top;
  if (target.bottom <= view.bottom) return 0;
  return Math.min(target.bottom - view.bottom, target.top - view.top);
}

function showCard({ root, scroller, thread }: CardReveal): boolean {
  const card = root.querySelector(`[data-thread="${thread}"]`);
  if (card === null) return false;
  scroller.scrollTop += nearestShift(
    card.getBoundingClientRect(),
    scroller.getBoundingClientRect(),
  );
  return true;
}

function revealCard(reveal: CardReveal): () => void {
  const watch = new MutationObserver(() => {
    if (showCard(reveal)) stop();
  });
  const frame = requestAnimationFrame(() => {
    if (showCard(reveal)) stop();
    else watch.observe(reveal.root, { childList: true, subtree: true });
  });
  function stop(): void {
    cancelAnimationFrame(frame);
    watch.disconnect();
    for (const intent of USER_SCROLL_INTENTS) {
      reveal.scroller.removeEventListener(intent, stop);
    }
  }
  for (const intent of USER_SCROLL_INTENTS) {
    reveal.scroller.addEventListener(intent, stop, { passive: true });
  }
  return stop;
}

export function useThreadReveal({
  list,
  root,
  selected,
  target,
}: ThreadReveal): void {
  const shown = useRef(selected);
  const pending = useRef<PendingReveal | null>(null);

  useLayoutEffect(
    () => () => {
      pending.current?.stop();
    },
    [],
  );

  useLayoutEffect(() => {
    if (pending.current !== null && pending.current.thread !== selected) {
      pending.current.stop();
      pending.current = null;
    }
    if (selected === null) {
      shown.current = null;
      return;
    }
    if (target === null || root === null || shown.current === selected) return;
    shown.current = selected;
    const scroller = list.current?.scrollElement() ?? null;
    if (scroller === null) return;
    const row = root.querySelector(`[data-row-key="${target}"]`);
    const view = scroller.getBoundingClientRect();
    if (row !== null && inRevealZone(row.getBoundingClientRect(), view)) return;
    list.current?.scrollToKey(target, {
      align: target === OUTDATED_ROW_KEY ? "start" : "center",
    });
    pending.current = {
      thread: selected,
      stop: revealCard({ root, scroller, thread: selected }),
    };
  }, [list, root, selected, target]);
}
