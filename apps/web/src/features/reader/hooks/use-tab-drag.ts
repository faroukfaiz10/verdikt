import { useEffect, useRef, useState } from "react";

type DropBar = { left: number; top: number; height: number };

export type TabDrag = {
  dragging: string | null;
  pointer: { x: number; y: number } | null;
  bar: DropBar | null;
  tabProps: (path: string) => {
    onPointerDown: (event: React.PointerEvent) => void;
  };
};

type Drop = { index: number; bar: DropBar };

type Lifted = { path: string; x: number; y: number; drop: Drop | null };

type Gesture = {
  event: React.PointerEvent;
  path: string;
  strip: HTMLElement | null;
  paths: readonly string[];
  onDrag: (lifted: Lifted | null) => void;
  onMove: (path: string, index: number) => void;
  unmounted: AbortSignal | null;
};

const LIFT_DISTANCE = 5;

const BAR_INSET = 5;

const TAB = "[data-tab]";

function dropAt(
  strip: HTMLElement | null,
  at: { from: number; x: number; y: number },
): Drop | null {
  if (strip === null) return null;
  const box = strip.getBoundingClientRect();
  const inside =
    at.x >= box.left &&
    at.x <= box.right &&
    at.y >= box.top &&
    at.y <= box.bottom;
  if (!inside) return null;
  const tabs = [...strip.querySelectorAll(TAB)].map((tab) =>
    tab.getBoundingClientRect(),
  );
  const before = tabs.findIndex((tab) => at.x < tab.left + tab.width / 2);
  const index = before === -1 ? tabs.length : before;
  if (index === at.from || index === at.from + 1) return null;
  const left = tabs[index]?.left ?? (tabs.at(-1)?.right ?? box.left) + 2;
  return {
    index,
    bar: {
      left: Math.round(left) - 2,
      top: box.top + BAR_INSET,
      height: box.height - BAR_INSET * 2,
    },
  };
}

function swallow(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
}

function swallowNextClick(): void {
  window.addEventListener("click", swallow, true);
  setTimeout(() => {
    window.removeEventListener("click", swallow, true);
  }, 0);
}

function followDrag(gesture: Gesture): void {
  if (gesture.event.button !== 0) return;
  const following = new AbortController();
  const { signal } = following;
  const tab = gesture.event.currentTarget;
  const { pointerId } = gesture.event;
  const origin = { x: gesture.event.clientX, y: gesture.event.clientY };
  const from = gesture.paths.indexOf(gesture.path);
  let lifted: Lifted | null = null;

  const move = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    const far =
      Math.hypot(event.clientX - origin.x, event.clientY - origin.y) >=
      LIFT_DISTANCE;
    if (lifted === null && !far) return;
    if (lifted === null) {
      document.getSelection()?.removeAllRanges();
      tab.setPointerCapture(pointerId);
    }
    lifted = {
      path: gesture.path,
      x: event.clientX,
      y: event.clientY,
      drop: dropAt(gesture.strip, {
        from,
        x: event.clientX,
        y: event.clientY,
      }),
    };
    gesture.onDrag(lifted);
  };

  const stop = (commit: boolean): void => {
    following.abort();
    if (lifted === null) return;
    const { drop: target } = lifted;
    gesture.onDrag(null);
    swallowNextClick();
    if (commit && target !== null) gesture.onMove(gesture.path, target.index);
  };

  function drop(): void {
    stop(true);
  }

  function cancel(): void {
    stop(false);
  }

  function escape(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    if (lifted !== null) {
      event.preventDefault();
      event.stopPropagation();
    }
    cancel();
  }

  gesture.unmounted?.addEventListener(
    "abort",
    () => {
      following.abort();
    },
    { signal },
  );
  window.addEventListener("pointermove", move, { signal });
  window.addEventListener("pointerup", drop, { signal });
  window.addEventListener("pointercancel", cancel, { signal });
  tab.addEventListener("lostpointercapture", cancel, { signal });
  window.addEventListener("keydown", escape, { capture: true, signal });
}

export function useTabDrag(tabs: {
  strip: React.RefObject<HTMLElement | null>;
  paths: readonly string[];
  onMove: (path: string, index: number) => void;
}): TabDrag {
  const [lifted, setLifted] = useState<Lifted | null>(null);
  const mounted = useRef<AbortController | null>(null);
  useEffect(() => {
    const live = new AbortController();
    mounted.current = live;
    return () => {
      live.abort();
    };
  }, []);
  return {
    dragging: lifted?.path ?? null,
    pointer: lifted === null ? null : { x: lifted.x, y: lifted.y },
    bar: lifted?.drop?.bar ?? null,
    tabProps: (path) => ({
      onPointerDown: (event) => {
        followDrag({
          event,
          path,
          strip: tabs.strip.current,
          paths: tabs.paths,
          onDrag: setLifted,
          onMove: tabs.onMove,
          unmounted: mounted.current?.signal ?? null,
        });
      },
    }),
  };
}
