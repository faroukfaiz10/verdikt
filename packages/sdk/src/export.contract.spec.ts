import { describe, expect, it } from "vitest";

import { revealExportInputSchema } from "./export.contract.js";

describe("revealExportInputSchema", () => {
  it("takes the name of an export, with or without the copy number", () => {
    for (const name of [
      "verdikt-export-2026-11-13.zip",
      "verdikt-export-2026-11-13-2.zip",
    ]) {
      expect(revealExportInputSchema.parse({ name })).toEqual({ name });
    }
  });

  it("refuses a path, another file or a name with more than an export's", () => {
    for (const name of [
      "/Users/someone/Downloads/verdikt-export-2026-11-13.zip",
      "../verdikt-export-2026-11-13.zip",
      "verdikt-export-2026-11-13.zip.partial",
      "notes.zip",
      "",
    ]) {
      expect(revealExportInputSchema.safeParse({ name }).success).toBe(false);
    }
    expect(
      revealExportInputSchema.safeParse({
        name: "verdikt-export-2026-11-13.zip",
        path: "/",
      }).success,
    ).toBe(false);
  });
});
