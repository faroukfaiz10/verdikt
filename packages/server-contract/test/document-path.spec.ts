import { describe, expect, it } from "vitest";

import {
  DOCUMENT_PATH_MAX,
  documentKindOf,
  documentPathRefusal,
} from "../src/document-path.js";

describe("documentKindOf", () => {
  it.each([
    [".verdikt/tasks/a/plan.md", "markdown"],
    ["docs/REPORT.MD", "markdown"],
    [".verdikt/tasks/a/page.html", "html"],
    ["notes.txt", null],
    ["page.htm", null],
    ["md", null],
  ])("names %s as %s", (path, kind) => {
    expect(documentKindOf(path)).toBe(kind);
  });
});

describe("documentPathRefusal", () => {
  it.each([
    ".verdikt/tasks/a/plan.md",
    "docs/guide.html",
    "a.md",
    `${"p".repeat(DOCUMENT_PATH_MAX - 3)}.md`,
  ])("accepts %s", (path) => {
    expect(documentPathRefusal(path)).toBeNull();
  });

  it.each([
    ["", "empty"],
    [`${"p".repeat(DOCUMENT_PATH_MAX - 2)}.md`, "too long"],
    ["/etc/plan.md", "absolute"],
    ["docs\\plan.md", "backslash"],
    ["docs/pl\u0000an.md", "control character"],
    ["docs/pl\nan.md", "control character"],
    ["docs/pl\u007fan.md", "control character"],
    ["docs/%2e%2e/plan.md", "percent-encoded"],
    ["docs%2Fplan.md", "percent-encoded"],
    ["docs%5cplan.md", "percent-encoded"],
    ["docs%00plan.md", "percent-encoded"],
    ["docs//plan.md", "empty segment"],
    ["docs/plan.md/", "empty segment"],
    ["./plan.md", "dot segment"],
    ["docs/../plan.md", "dot segment"],
    ["docs/plan.txt", "not a document"],
  ])("refuses %j as %s", (path, reason) => {
    expect(documentPathRefusal(path)).toBe(reason);
  });
});

const SHARED_PATH_CASES: readonly [string, boolean][] = [
  [".verdikt/tasks/a/plan.md", true],
  ["docs/guide.html", true],
  ["docs/REPORT.MD", true],
  ["notes/résumé #2?.md", true],
  ["docs/50%.md", true],
  ["docs/pl\u0085an.md", true],
  ["docs/pl an.md", true],
  [`${"p".repeat(1021)}.md`, true],
  [`${"p".repeat(1022)}.md`, false],
  ["", false],
  ["/etc/plan.md", false],
  ["docs\\plan.md", false],
  ["docs/pl\u0000an.md", false],
  ["docs/pl\nan.md", false],
  ["docs/pl\u001fan.md", false],
  ["docs/pl\u007fan.md", false],
  ["docs/%2e%2e/plan.md", false],
  ["docs%2Fplan.md", false],
  ["docs%5cplan.md", false],
  ["docs%00plan.md", false],
  ["docs//plan.md", false],
  ["docs/plan.md/", false],
  ["./plan.md", false],
  ["docs/../plan.md", false],
  ["docs/plan.txt", false],
  ["md", false],
];

it.each(SHARED_PATH_CASES)(
  "accepts %j: %s, like parseDocUrl in apps/web (keep this table equal to the one in apps/web/src/lib/doc-link.spec.ts)",
  (path, accepted) => {
    expect(documentPathRefusal(path) === null).toBe(accepted);
  },
);
