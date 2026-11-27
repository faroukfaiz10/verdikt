import { TaskMapper } from "@repo/core/modules/task/mappers/task.mapper";
import { describe, expect, it } from "vitest";

const ORG_ID = "0190a3c2-7b1e-7c00-8000-0000000000a1";

function pulled(visibility: unknown): Record<string, unknown> {
  return {
    id: "0190a3c2-7b1e-7c00-8000-0000000000c1",
    owner: "0190a3c2-7b1e-7c00-8000-0000000000a2",
    visibility,
    createdAt: "2026-11-14T10:00:00.000Z",
    updatedAt: "2026-11-14T10:00:00.000Z",
    deletedAt: null,
    title: "Ship the release",
    repoName: "verdikt",
    branch: null,
    position: 0,
    state: "on",
    pinned: false,
    archivedAt: null,
    archivedDocuments: null,
  };
}

describe("TaskMapper", () => {
  const mapper = new TaskMapper();

  it("keeps a pulled task whose visibility it does not know, reads it as private and writes it back unchanged", () => {
    const task = mapper.fromRemote({ orgId: ORG_ID, row: pulled("team") });

    expect(task?.visibility).toBe("private");
    expect(task && mapper.toPersistence(task).visibility).toBe("team");
  });

  it("reads a visibility it knows as it came", () => {
    const task = mapper.fromRemote({
      orgId: ORG_ID,
      row: pulled("organization"),
    });

    expect(task?.visibility).toBe("organization");
  });

  it("skips a pulled task without a visibility", () => {
    expect(mapper.fromRemote({ orgId: ORG_ID, row: pulled("") })).toBeNull();
  });
});
