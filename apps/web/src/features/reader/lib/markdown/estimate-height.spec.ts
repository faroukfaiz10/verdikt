import { expect, it } from "vitest";

import {
  blockGap,
  estimateHeight,
} from "~/features/reader/lib/markdown/estimate-height";

it("estimates a heading by its level", () => {
  expect(
    [1, 2, 3, 4, 6].map((level) => estimateHeight({ kind: "heading", level })),
  ).toEqual([64, 76, 56, 48, 48]);
});

it("wraps a paragraph at 91 characters a line, 26 px each", () => {
  expect(estimateHeight({ kind: "paragraph", text: "" })).toBe(26);
  expect(estimateHeight({ kind: "paragraph", text: "x".repeat(91) })).toBe(26);
  expect(estimateHeight({ kind: "paragraph", text: "x".repeat(92) })).toBe(52);
});

it("estimates lists, quotes, code, tables and rules", () => {
  expect(estimateHeight({ kind: "list", items: ["a", "b"] })).toBe(64);
  expect(estimateHeight({ kind: "quote", paragraphs: ["a"] })).toBe(57);
  expect(estimateHeight({ kind: "code", lines: 3 })).toBe(90);
  expect(estimateHeight({ kind: "table", rows: 3 })).toBe(111);
  expect(estimateHeight({ kind: "rule" })).toBe(49);
});

it("keeps 280 px for a diagram, framed like code", () => {
  const diagram = { kind: "diagram" } as const;
  const text = { kind: "paragraph", text: "a" } as const;
  expect(estimateHeight(diagram)).toBe(280);
  expect(blockGap(text, diagram)).toBe(20);
  expect(blockGap(diagram, text)).toBe(20);
});

it("estimates a change card by its notes and its diff lines", () => {
  expect(estimateHeight({ kind: "change", notes: [], lines: 3 })).toBe(114);
  expect(
    estimateHeight({ kind: "change", notes: ["a", "x".repeat(92)], lines: 1 }),
  ).toBe(40 + 41 + 62 + 20 + 14);
});

it("spaces blocks the way the mockup does", () => {
  const h1 = { kind: "heading", level: 1 } as const;
  const h2 = { kind: "heading", level: 2 } as const;
  const h3 = { kind: "heading", level: 3 } as const;
  const h4 = { kind: "heading", level: 4 } as const;
  const text = { kind: "paragraph", text: "a" } as const;
  const code = { kind: "code", lines: 1 } as const;
  expect(blockGap(null, h1)).toBe(0);
  expect(blockGap(h1, h2)).toBe(10);
  expect(blockGap(text, h2)).toBe(44);
  expect(blockGap(text, h3)).toBe(34);
  expect(blockGap(text, h4)).toBe(28);
  expect(blockGap(h1, text)).toBe(18);
  expect(blockGap(h2, code)).toBe(12);
  expect(blockGap(text, code)).toBe(20);
  expect(blockGap(code, text)).toBe(20);
  expect(blockGap(text, text)).toBe(16);
});

it("spaces a change card from what comes before it", () => {
  const h3 = { kind: "heading", level: 3 } as const;
  const text = { kind: "paragraph", text: "a" } as const;
  const change = { kind: "change", notes: [], lines: 1 } as const;
  expect(blockGap(h3, change)).toBe(14);
  expect(blockGap(change, change)).toBe(20);
  expect(blockGap(text, change)).toBe(28);
  expect(blockGap(change, text)).toBe(20);
  expect(blockGap(change, h3)).toBe(34);
});
