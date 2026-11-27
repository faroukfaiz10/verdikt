import { useEffect, useState } from "react";

const HOVER_DELAY = 300;

const LINK = "[data-target]";

function linkOf(target: EventTarget | null): Element | null {
  return target instanceof Element ? target.closest(LINK) : null;
}

export function useLinkTooltip(root: HTMLElement | null): Element | null {
  const [anchor, setAnchor] = useState<Element | null>(null);

  useEffect(() => {
    if (root === null) return;
    let timer = 0;
    const close = () => {
      window.clearTimeout(timer);
      setAnchor(null);
    };
    const hover = (event: Event) => {
      const link = linkOf(event.target);
      window.clearTimeout(timer);
      if (link === null) {
        setAnchor(null);
        return;
      }
      timer = window.setTimeout(() => {
        setAnchor(link);
      }, HOVER_DELAY);
    };
    const focus = (event: Event) => {
      window.clearTimeout(timer);
      setAnchor(linkOf(event.target));
    };
    root.addEventListener("mouseover", hover);
    root.addEventListener("focusin", focus);
    root.addEventListener("focusout", close);
    root.addEventListener("mouseleave", close);
    root.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.clearTimeout(timer);
      root.removeEventListener("mouseover", hover);
      root.removeEventListener("focusin", focus);
      root.removeEventListener("focusout", close);
      root.removeEventListener("mouseleave", close);
      root.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [root]);

  return anchor !== null && root?.contains(anchor) === true ? anchor : null;
}
