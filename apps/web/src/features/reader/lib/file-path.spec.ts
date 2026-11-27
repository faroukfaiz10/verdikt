import { expect, it } from "vitest";

import {
  documentKindOf,
  fileName,
  folderOf,
  iconKindOf,
} from "~/features/reader/lib/file-path";

it("splits a path into its folder and its name", () => {
  expect(fileName("src/api/router.ts")).toBe("router.ts");
  expect(folderOf("src/api/router.ts")).toBe("src/api/");
  expect(fileName("README.md")).toBe("README.md");
  expect(folderOf("README.md")).toBe("");
});

it("draws a file by the kind its extension names", () => {
  expect(iconKindOf("docs/plan.md")).toBe("markdown");
  expect(iconKindOf("NOTES.Markdown")).toBe("markdown");
  expect(iconKindOf("report.html")).toBe("html");
  expect(iconKindOf("old/report.HTM")).toBe("html");
  expect(iconKindOf("src/api/router.ts")).toBe("text");
  expect(iconKindOf("Makefile")).toBe("text");
});

it("knows a document only by the extensions the host lists as documents", () => {
  expect(documentKindOf("docs/plan.MD")).toBe("markdown");
  expect(documentKindOf("report.html")).toBe("html");
  expect(documentKindOf("old/report.htm")).toBeNull();
  expect(documentKindOf("NOTES.markdown")).toBeNull();
  expect(documentKindOf("src/api/router.ts")).toBeNull();
});
