import { useEffect, useState } from "react";

import type { BubbleAnchor } from "~/components/ui/selection-bubble";
import type { AnchorCapture } from "~/lib/comment-anchor";

type Pending = {
  capture: AnchorCapture;
  anchor: BubbleAnchor;
  ready: boolean;
};

type SelectionBubble = {
  capture: AnchorCapture | null;
  anchor: BubbleAnchor | null;
  onCapture: (capture: AnchorCapture | null) => void;
};

const BUBBLE_DELAY = 120;

function anchorOf(): BubbleAnchor | null {
  const selection = document.getSelection();
  if (selection === null || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0).cloneRange();
  const start = range.startContainer;
  const context = start instanceof Element ? start : start.parentElement;
  if (context === null) return null;
  return {
    rect: () => range.getClientRects()[0] ?? range.getBoundingClientRect(),
    context,
  };
}

export function useSelectionBubble(): SelectionBubble {
  const [pending, setPending] = useState<Pending | null>(null);
  useEffect(() => {
    if (pending === null || pending.ready) return;
    const show = () => {
      setPending((held) => (held === null ? null : { ...held, ready: true }));
    };
    const timer = window.setTimeout(show, BUBBLE_DELAY);
    document.addEventListener("mouseup", show);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mouseup", show);
    };
  }, [pending]);

  return {
    capture: pending?.capture ?? null,
    anchor: pending?.ready === true ? pending.anchor : null,
    onCapture: (capture) => {
      const anchor = capture === null ? null : anchorOf();
      setPending(
        capture === null || anchor === null
          ? null
          : { capture, anchor, ready: false },
      );
    },
  };
}
