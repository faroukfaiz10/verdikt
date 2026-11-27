import { expect, it } from "vitest";

import { fenceLineOf } from "~/features/reader/lib/mermaid/source-lines";

it("keeps the line of a source mermaid has nothing to clean", () => {
  expect(fenceLineOf("flowchart LR\n  A --> B\n  B --> C", 2)).toBe(2);
});

it("finds a line behind a frontmatter, its blank lines, a directive and comments", () => {
  const source = [
    "---",
    "title: Flow",
    "---",
    "",
    '%%{init: {"theme": "forest"}}%%',
    "%% The flow",
    "",
    "%% of a request",
    "flowchart LR",
    "  A --> B",
  ].join("\n");

  expect(fenceLineOf(source, 2)).toBe(10);
});

it("squeezes the blank lines after a brace in a flowchart only", () => {
  const lines = ["  A{Start}", "", "", "  A --> B"];

  expect(fenceLineOf(["flowchart LR", ...lines].join("\n"), 3)).toBe(5);
  expect(fenceLineOf(["graph LR", ...lines].join("\n"), 3)).toBe(5);
  expect(fenceLineOf(["stateDiagram-v2", ...lines].join("\n"), 3)).toBe(3);
});

it("reads the line where the text starts, after a directive over lines", () => {
  const source =
    '%%{init: {\n  "theme": "forest"\n}}%% flowchart LR\n  A --> B';

  expect(fenceLineOf(source, 1)).toBe(3);
  expect(fenceLineOf(source, 2)).toBe(4);
});

it("marks the last line that holds text for a line beyond it, or before the first", () => {
  const source = "flowchart LR\n  A --> B\n\n\n";

  expect(fenceLineOf(source, 9)).toBe(2);
  expect(fenceLineOf(source, 0)).toBe(1);
});

it("marks no line in a source with no text", () => {
  expect(fenceLineOf("%% only a comment\n\n", 1)).toBeNull();
  expect(fenceLineOf("", 1)).toBeNull();
});
