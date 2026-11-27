import { ExportNameDomainService } from "@repo/core/modules/export/domain/services/export-name/export-name.domain-service";
import { describe, expect, it } from "vitest";

describe("ExportNameDomainService", () => {
  const names = new ExportNameDomainService();

  it("names the archive after the local day", () => {
    expect(names.archiveName(new Date(2026, 10, 3, 23, 59))).toBe(
      "verdikt-export-2026-11-03.zip",
    );
  });

  it.each([
    {
      name: "verdikt-export-2026-11-03.zip",
      copy: 1,
      expected: "verdikt-export-2026-11-03.zip",
    },
    {
      name: "verdikt-export-2026-11-03.zip",
      copy: 2,
      expected: "verdikt-export-2026-11-03-2.zip",
    },
    { name: "Plan.md", copy: 3, expected: "Plan-3.md" },
    { name: "fix-it", copy: 2, expected: "fix-it-2" },
    { name: "docs/notes.md", copy: 2, expected: "docs/notes-2.md" },
    { name: ".env", copy: 2, expected: ".env-2" },
  ])("names copy $copy of $name $expected", ({ name, copy, expected }) => {
    expect(names.copyOf(name, copy)).toBe(expected);
  });

  it("takes the first copy no other name holds, whatever its case", () => {
    const taken = new Set<string>();

    expect(
      ["plan.md", "Plan.md", "PLAN.md", "notes.md"].map((name) =>
        names.freeName(name, taken),
      ),
    ).toEqual(["plan.md", "Plan-2.md", "PLAN-3.md", "notes.md"]);
  });
});
