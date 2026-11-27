import { useEffectEvent, useLayoutEffect, useState } from "react";

import { unitRootsOf } from "~/features/reader/lib/anchor/unit-roots";
import type { OpenUnit } from "~/features/reader/lib/anchor/unit-threads";

type CommentHosts = {
  element: HTMLElement | null;
  open: OpenUnit | null;
  onHost: (under: HTMLElement | null) => void;
};

export function inListItem(open: OpenUnit | null): boolean {
  return open?.kind === "list-item";
}

export function useCommentHosts({ element, open, onHost }: CommentHosts): void {
  const [host] = useState(() => {
    const div = document.createElement("div");
    div.dataset.commentHost = "";
    div.dataset.findSkip = "";
    return div;
  });
  const publish = useEffectEvent((under: HTMLElement | null) => {
    onHost(under);
  });
  const unit = inListItem(open) ? (open?.unit ?? null) : null;

  useLayoutEffect(() => {
    if (element === null || unit === null) return;
    const item = unitRootsOf(element)[unit];
    if (item === undefined) return;
    const nested = [...item.children].find((child) => child.matches("ul, ol"));
    item.insertBefore(host, nested ?? null);
    publish(host);
    return () => {
      host.remove();
      publish(null);
    };
  }, [element, host, unit]);
}
