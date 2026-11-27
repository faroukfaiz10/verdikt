import { SharedFolderAggregate } from "@repo/core/modules/team/domain/shared-folder/shared-folder.aggregate";
import { describe, expect, it } from "vitest";

describe("SharedFolderAggregate", () => {
  it("links one of my tasks to a member task, under the id of my task", () => {
    const at = new Date("2026-11-20T10:00:00.000Z");

    const folder = SharedFolderAggregate.link({
      taskId: "0190a3c2-7b1e-7c00-8000-000000000001",
      memberTaskId: "0193f5a0-7c1e-7a00-8000-000000000001",
      memberId: "member-grace",
      memberName: "Grace",
      memberTaskTitle: "Their task 1",
      orgId: "org-1",
      at,
    });

    expect({
      id: folder.id,
      taskId: folder.taskId,
      memberTaskId: folder.memberTaskId,
      memberId: folder.memberId,
      memberName: folder.memberName,
      memberTaskTitle: folder.memberTaskTitle,
      orgId: folder.orgId,
      createdAt: folder.createdAt,
    }).toEqual({
      id: "0190a3c2-7b1e-7c00-8000-000000000001",
      taskId: "0190a3c2-7b1e-7c00-8000-000000000001",
      memberTaskId: "0193f5a0-7c1e-7a00-8000-000000000001",
      memberId: "member-grace",
      memberName: "Grace",
      memberTaskTitle: "Their task 1",
      orgId: "org-1",
      createdAt: at,
    });
  });
});
