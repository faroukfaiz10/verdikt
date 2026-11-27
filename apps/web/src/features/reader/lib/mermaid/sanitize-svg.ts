import DOMPurify from "dompurify";

import { reachesOutside } from "~/features/reader/lib/mermaid/loads-url";

export type SanitizedSvg =
  | { status: "clean"; svg: string; width: number; height: number }
  | { status: "reaches-outside" }
  | { status: "unreadable" };

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const VIEW_BOX =
  /^\s*(-?[\d.e]+)[\s,]+(-?[\d.e]+)[\s,]+([\d.e]+)[\s,]+([\d.e]+)\s*$/i;

const FORBIDDEN_TAGS = ["image", "use", "foreignObject", "foreignobject"];

const FORBIDDEN_ATTRIBUTES = ["href", "xlink:href", "target"];

const LINK_PRESENTATION = ["transform", "class", "style"];

const purifier = DOMPurify();

purifier.addHook("uponSanitizeAttribute", (_node, data) => {
  if (reachesOutside(data.attrValue)) data.keepAttr = false;
});

function sizeOf(svg: Element): { width: number; height: number } | null {
  const box = VIEW_BOX.exec(svg.getAttribute("viewBox") ?? "");
  const width = Number(box?.[3]);
  const height = Number(box?.[4]);
  return width > 0 && height > 0 ? { width, height } : null;
}

function withoutMaxWidth(svg: SVGSVGElement): void {
  svg.style.removeProperty("max-width");
  if (svg.style.length === 0) svg.removeAttribute("style");
}

function unwrapLinks(svg: SVGSVGElement): void {
  for (const link of svg.querySelectorAll("a")) {
    const group = svg.ownerDocument.createElementNS(SVG_NAMESPACE, "g");
    for (const name of LINK_PRESENTATION) {
      const value = link.getAttribute(name);
      if (value !== null) group.setAttribute(name, value);
    }
    group.append(...link.childNodes);
    link.replaceWith(group);
  }
}

function styleReachesOutside(svg: SVGSVGElement): boolean {
  return [...svg.querySelectorAll("style")].some((sheet) =>
    reachesOutside(sheet.textContent),
  );
}

export function sanitizeSvg(svg: string): SanitizedSvg {
  const fragment = purifier.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: FORBIDDEN_TAGS,
    FORBID_ATTR: FORBIDDEN_ATTRIBUTES,
    RETURN_DOM_FRAGMENT: true,
  });
  const drawing = fragment.firstElementChild;
  if (!(drawing instanceof SVGSVGElement)) return { status: "unreadable" };
  if (styleReachesOutside(drawing)) return { status: "reaches-outside" };
  const size = sizeOf(drawing);
  if (size === null) return { status: "unreadable" };
  unwrapLinks(drawing);
  drawing.setAttribute("width", String(size.width));
  drawing.setAttribute("height", String(size.height));
  withoutMaxWidth(drawing);
  return { status: "clean", svg: drawing.outerHTML, ...size };
}
