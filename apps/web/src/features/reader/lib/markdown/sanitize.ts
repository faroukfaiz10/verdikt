import DOMPurify from "dompurify";

import { lineRangeOf } from "~/features/reader/lib/line-range";

const ALLOWED_TAGS = [
  "a",
  "blockquote",
  "br",
  "code",
  "del",
  "div",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "img",
  "input",
  "label",
  "li",
  "ol",
  "p",
  "pre",
  "s",
  "span",
  "strong",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "ul",
];

export type HtmlPiece = { owner: object; part: string; html: string };

const ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
  A: ["href", "title", "data-path"],
  CODE: ["data-path", "data-lines"],
  DIV: ["class"],
  IMG: ["src", "alt", "title"],
  INPUT: ["type", "checked", "disabled"],
  LABEL: ["class"],
  LI: ["class"],
  OL: ["start", "class"],
  P: ["class"],
  SPAN: ["class"],
  TD: ["style"],
  TH: ["style"],
  UL: ["class"],
};

const ALLOWED_ATTR = [...new Set(Object.values(ATTRIBUTES).flat())];

const ALIGNMENT = /^text-align:(left|right|center)$/;

const UNSAFE_CHARACTER = /[\s\p{Cc}]/u;

const SCHEME = /^[a-z][a-z\d+.-]*:/i;

const WEB = /^https?:/i;

const LINK = /^(https?:|mailto:|#)/i;

const SPAN_CLASSES = new Set(["dir", "nw", "ln"]);

const sanitized = new WeakMap<object, Map<string, string>>();

const purifier = DOMPurify();

function isRelative(url: string): boolean {
  return !SCHEME.test(url) && !url.startsWith("//") && !url.startsWith("#");
}

function keeps(attribute: { name: string; value: string }): boolean {
  if (UNSAFE_CHARACTER.test(attribute.value)) {
    return attribute.name !== "href" && attribute.name !== "src";
  }
  switch (attribute.name) {
    case "data-lines": {
      return lineRangeOf(attribute.value) !== null;
    }
    case "style": {
      return ALIGNMENT.test(attribute.value);
    }
    case "href": {
      return LINK.test(attribute.value) || isRelative(attribute.value);
    }
    case "src": {
      return WEB.test(attribute.value) || isRelative(attribute.value);
    }
    default: {
      return true;
    }
  }
}

purifier.addHook("uponSanitizeAttribute", (node, data) => {
  const allowed = ATTRIBUTES[node.nodeName] ?? [];
  const spanClass = node.nodeName === "SPAN" && data.attrName === "class";
  data.keepAttr =
    allowed.includes(data.attrName) &&
    keeps({ name: data.attrName, value: data.attrValue }) &&
    (!spanClass || SPAN_CLASSES.has(data.attrValue));
});

purifier.addHook("afterSanitizeAttributes", (node) => {
  if (node.nodeName !== "INPUT") return;
  if (node.getAttribute("type") === "checkbox") {
    node.setAttribute("disabled", "disabled");
  } else {
    node.remove();
  }
});

export function sanitizedHtml({ owner, part, html }: HtmlPiece): string {
  const parts = sanitized.get(owner) ?? new Map<string, string>();
  sanitized.set(owner, parts);
  const known = parts.get(part);
  if (known !== undefined) return known;
  const clean = purifier.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });
  parts.set(part, clean);
  return clean;
}
