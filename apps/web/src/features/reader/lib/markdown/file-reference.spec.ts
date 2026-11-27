import { expect, it } from "vitest";

import {
  fileReference,
  linkedPath,
} from "~/features/reader/lib/markdown/file-reference";

it("reads a path, with a line or a range of lines", () => {
  expect(fileReference("src/api/public/router.ts")).toEqual({
    path: "src/api/public/router.ts",
    lines: null,
  });
  expect(fileReference("package.json:12")).toEqual({
    path: "package.json",
    lines: { from: 12, to: 12 },
  });
  expect(fileReference(".github/workflows/ci.yml:12-30")).toEqual({
    path: ".github/workflows/ci.yml",
    lines: { from: 12, to: 30 },
  });
});

it("keeps an inverted range to its first line", () => {
  expect(fileReference("a.ts:30-12")?.lines).toEqual({ from: 30, to: 30 });
});

it("refuses what is not a path to a file", () => {
  for (const text of [
    "auth()",
    "a/b",
    "src/a.ts:0",
    "src/a.ts:",
    "/abs/a.ts",
    "a b.ts",
    "RATE_LIMIT_ENABLED",
    "",
  ]) {
    expect(fileReference(text)).toBeNull();
  }
});

it("takes the path of a relative link, never of a web link or an anchor", () => {
  expect(linkedPath("research.md", "")).toBe("research.md");
  expect(linkedPath("./docs/rate-limits.md#limits", "")).toBe(
    "docs/rate-limits.md",
  );
  expect(linkedPath("docs/a%20b.md", "")).toBeNull();
  expect(linkedPath("docs/%E0%A4%A.md", "")).toBeNull();
  expect(linkedPath("https://example.com/a.md", "")).toBeNull();
  expect(linkedPath("mailto:alex@example.com", "")).toBeNull();
  expect(linkedPath("#rollout", "")).toBeNull();
  expect(linkedPath("/etc/hosts.txt", "")).toBeNull();
  expect(linkedPath("docs/", "")).toBeNull();
});

it("follows a relative link from the folder of its document, never above the root", () => {
  expect(linkedPath("./y.md", "docs/x/")).toBe("docs/x/y.md");
  expect(linkedPath("../z.md", "docs/x/")).toBe("docs/z.md");
  expect(linkedPath("a/./b/../c.md", "docs/")).toBe("docs/a/c.md");
  expect(linkedPath("../../w.md", "docs/x/")).toBe("w.md");
  expect(linkedPath("../../../w.md", "docs/x/")).toBeNull();
});
