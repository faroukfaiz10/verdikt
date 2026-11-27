import { useId, useLayoutEffect, useRef } from "react";

import type { Drawing } from "~/features/reader/lib/mermaid/diagram-engine";

type DiagramSvgProps = { drawing: Drawing; label: string };

export function DiagramSvg({ drawing, label }: DiagramSvgProps) {
  const root = useRef<HTMLDivElement>(null);
  const inserted = useRef<string | null>(null);
  const copy = useId();
  const svg = drawing.svg.replaceAll(drawing.id, `${drawing.id}${copy}`);

  useLayoutEffect(() => {
    const element = root.current;
    if (element === null || inserted.current === svg) return;
    element.innerHTML = svg;
    element.firstElementChild?.setAttribute("aria-hidden", "true");
    inserted.current = svg;
  }, [svg]);

  return <div ref={root} role="img" aria-label={label} data-diagram-svg="" />;
}
