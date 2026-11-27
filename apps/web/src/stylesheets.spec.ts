import { expect, it } from "vitest";

const sheets = import.meta.glob<string>("./**/*.css", {
  query: "?raw",
  import: "default",
  eager: true,
});

const COMMENT = /\/\*[\s\S]*?\*\//gu;
const PRELUDE = /[^{};]+(?=\{)/gu;
const DOCUMENT_ANCHOR = /^(?:html|body|:root)(?![\w-])/u;
const COMBINATOR = /[\s>+~]/u;

function withoutParentheses(selector: string): string {
  let depth = 0;
  let kept = "";
  for (const char of selector) {
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    } else if (depth === 0) {
      kept += char;
    }
  }
  return kept;
}

function selectorsOf(prelude: string): string[] {
  const selectors: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of prelude) {
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    }
    if (char === "," && depth === 0) {
      selectors.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  return [...selectors, current.trim()];
}

function restylesTheDocument(prelude: string): boolean {
  if (prelude.startsWith("@scope")) {
    return prelude.includes(":has(");
  }
  if (prelude.startsWith("@")) {
    return false;
  }
  return selectorsOf(prelude).some(
    (selector) =>
      DOCUMENT_ANCHOR.test(selector) &&
      selector.includes(":has(") &&
      COMBINATOR.test(withoutParentheses(selector)),
  );
}

function documentWideHasRules(css: string): string[] {
  return (css.replace(COMMENT, "").match(PRELUDE) ?? [])
    .map((prelude) => prelude.trim().replace(/\s+/gu, " "))
    .filter(restylesTheDocument);
}

it("a :has() on the document that styles its descendants, and a scope rooted on one, are told apart from a :has() that styles its own element", () => {
  expect(
    documentWideHasRules(`
      /* body:has(.old) * { color: red } */
      body:has([data-drag]) { --drag: on; }
      body:has([data-drag]),
      body:has([data-drag]) * { cursor: grabbing; }
      html:has(dialog[open]) > body { overflow: hidden; }
      .card:has(> img) .title { margin: 0; }
      @scope (:has(> [data-slot="menu"])) to (:scope > *) { .flex { display: flex; } }
      @scope (body) to (:scope > :not([data-slot="menu"])) { .flex { display: flex; } }
    `),
  ).toEqual([
    "body:has([data-drag]), body:has([data-drag]) *",
    "html:has(dialog[open]) > body",
    '@scope (:has(> [data-slot="menu"])) to (:scope > *)',
  ]);
});

it("no stylesheet makes every change of the page restyle the whole document through a :has() on it", () => {
  expect(Object.keys(sheets)).toContain("./index.css");
  expect(Object.keys(sheets)).toContain(
    "./features/command-menu/components/command-menu.css",
  );
  expect(
    Object.entries(sheets).flatMap(([path, css]) =>
      documentWideHasRules(css).map((rule) => `${path}: ${rule}`),
    ),
  ).toEqual([]);
});
