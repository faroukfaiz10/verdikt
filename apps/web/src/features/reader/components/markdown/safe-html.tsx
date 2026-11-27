import { useLayoutEffect, useRef } from "react";

import {
  type HtmlPiece,
  sanitizedHtml,
} from "~/features/reader/lib/markdown/sanitize";
import type {
  PathTarget,
  ResolvedPaths,
} from "~/features/reader/lib/reader-document";

type SafeHtmlProps = HtmlPiece & {
  targets: ResolvedPaths;
};

function activate(element: HTMLElement, target: PathTarget | undefined): void {
  if (target === undefined) {
    element.removeAttribute("data-target");
    element.removeAttribute("role");
    element.removeAttribute("tabindex");
    return;
  }
  element.dataset.target = target;
  element.setAttribute("role", "link");
  element.tabIndex = 0;
}

export function SafeHtml({ owner, part, html, targets }: SafeHtmlProps) {
  const root = useRef<HTMLDivElement>(null);
  const inserted = useRef<string | null>(null);
  const clean = sanitizedHtml({ owner, part, html });

  useLayoutEffect(() => {
    const element = root.current;
    if (element === null) return;
    if (inserted.current !== clean) {
      element.innerHTML = clean;
      inserted.current = clean;
    }
    for (const link of element.querySelectorAll<HTMLElement>("[data-path]")) {
      activate(link, targets.get(link.dataset.path ?? "")?.target);
    }
  }, [clean, targets]);

  return <div ref={root} data-markdown="" />;
}
