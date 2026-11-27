import {
  scopedTextOf,
  SKIPPED,
  type VisibleText,
} from "~/features/reader/lib/anchor/visible-text";

const ROOTS = "p, h1, h2, h3, h4, h5, h6, th, td, pre, li";

const CONTAINERS = "ul, ol, blockquote, table, div, hr";

const NESTED = `${ROOTS}, ${CONTAINERS}, [data-mark]`;

const TITLE = "markdown-alert-title";

const PRINTED = /\S/;

function hidden(element: Element, block: Element): boolean {
  const skipped = element.closest(SKIPPED);
  return skipped !== null && block.contains(skipped);
}

function holdsText(item: Element): boolean {
  for (const child of item.childNodes) {
    if (child instanceof Text && PRINTED.test(child.data)) return true;
    if (
      child instanceof Element &&
      !child.matches(NESTED) &&
      !child.matches(SKIPPED)
    ) {
      return true;
    }
  }
  return false;
}

function isRoot(element: Element, block: Element): boolean {
  if (hidden(element, block)) return false;
  if (element.classList.contains(TITLE)) return false;
  return element.tagName !== "LI" || holdsText(element);
}

function nested(element: Element): boolean {
  return element.matches(NESTED);
}

export function unitRootsOf(block: Element): Element[] {
  return [...block.querySelectorAll(ROOTS)].filter((element) =>
    isRoot(element, block),
  );
}

export function unitRootOf(node: Node): Element | null {
  const element = node instanceof Element ? node : node.parentElement;
  const block = element?.closest("[data-block]") ?? null;
  const root = element?.closest(`${ROOTS}, ${CONTAINERS}`) ?? null;
  if (block === null || root === null || !block.contains(root)) return null;
  if (root === block || !root.matches(ROOTS)) return null;
  return isRoot(root, block) ? root : null;
}

export function unitTextOf(root: Element): VisibleText {
  return scopedTextOf({ root, excluded: nested });
}
