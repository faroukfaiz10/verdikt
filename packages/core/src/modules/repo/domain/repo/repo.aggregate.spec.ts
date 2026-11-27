import { RepoAggregate } from "@repo/core/modules/repo/domain/repo/repo.aggregate";
import { describe, expect, it } from "vitest";

const AT = new Date("2026-11-14T10:00:00.000Z");
const ID = "0190a3c2-7b1e-7c00-8000-000000000001";

describe("RepoAggregate", () => {
  it("names a repo after the last folder of its root", () => {
    const repo = RepoAggregate.add({
      id: ID,
      root: "/Users/me/code/platform",
      at: AT,
    });

    expect(repo.name).toBe("platform");
    expect(repo.root).toBe("/Users/me/code/platform");
    expect(repo.createdAt).toEqual(AT);
  });

  it("ignores a trailing slash", () => {
    expect(
      RepoAggregate.add({ id: ID, root: "/code/widget/", at: AT }).name,
    ).toBe("widget");
  });
});
