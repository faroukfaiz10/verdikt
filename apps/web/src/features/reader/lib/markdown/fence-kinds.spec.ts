import { expect, it } from "vitest";

import { fenceKindOf } from "~/features/reader/lib/markdown/fence-kinds";

it("files a text fence that draws a tree as a tree", () => {
  expect(fenceKindOf({ language: "text", code: "src/\n└── a.ts" })).toBe(
    "tree",
  );
  expect(fenceKindOf({ language: "", code: "│ a" })).toBe("tree");
  expect(fenceKindOf({ language: "", code: "├ a" })).toBe("tree");
});

it("files every other fence as code", () => {
  expect(fenceKindOf({ language: "text", code: "plain" })).toBe("code");
  expect(fenceKindOf({ language: "ts", code: "// └──" })).toBe("code");
});

it("files a mermaid fence as a diagram, even one that draws a tree", () => {
  expect(fenceKindOf({ language: "mermaid", code: "flowchart LR" })).toBe(
    "diagram",
  );
  expect(fenceKindOf({ language: "mermaid", code: "└" })).toBe("diagram");
});
