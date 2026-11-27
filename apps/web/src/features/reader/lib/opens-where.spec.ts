import { expect, it } from "vitest";

import {
  editorLabel,
  opensWhere,
  targetOfKind,
} from "~/features/reader/lib/opens-where";

it.each([
  ["docs/plan.md", "tab"],
  ["src/api/router.ts", "tab"],
  ["Makefile", "tab"],
  ["src/ui/logo.png", "editor"],
  ["assets/Photo.JPG", "editor"],
  ["dist/app.wasm", "editor"],
])("guesses that %s opens in a %s", (path, target) => {
  expect(opensWhere(path)).toBe(target);
});

it.each([
  ["markdown", "tab"],
  ["html", "tab"],
  ["text", "tab"],
  ["other", "editor"],
  [null, null],
] as const)("opens a file the host reads as %s in a %s", (kind, target) => {
  expect(targetOfKind(kind)).toBe(target);
});

it("names the default editor, or your editor while the Open in list is unread", () => {
  expect(editorLabel("Zed")).toBe("Zed");
  expect(editorLabel(undefined)).toBe("your editor");
});
