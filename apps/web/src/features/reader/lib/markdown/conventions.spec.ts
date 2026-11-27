import { expect, it } from "vitest";

import {
  isPathHeading,
  tableShape,
} from "~/features/reader/lib/markdown/conventions";

it("reads a heading as a path when its text is one", () => {
  expect(isPathHeading("src/api/public/router.ts")).toBe(true);
  expect(isPathHeading("package.json")).toBe(true);
  expect(isPathHeading("A fixed window per token")).toBe(false);
  expect(isPathHeading("src/api/public/")).toBe(false);
});

it("shapes a table by its headers", () => {
  expect(tableShape(["a", "b", "c", "d", "e", "f"])).toEqual({
    wide: true,
    beforeAfter: false,
  });
  expect(tableShape([" Before ", "After"])).toEqual({
    wide: false,
    beforeAfter: true,
  });
  expect(tableShape(["after"])).toEqual({ wide: false, beforeAfter: false });
  expect(tableShape([])).toEqual({ wide: false, beforeAfter: false });
});
