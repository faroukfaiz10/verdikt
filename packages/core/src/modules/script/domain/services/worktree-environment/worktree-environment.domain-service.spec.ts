import { WorktreeEnvironmentDomainService } from "@repo/core/modules/script/domain/services/worktree-environment/worktree-environment.domain-service";
import { expect, it } from "vitest";

it("gives a worktree's processes the first port of the task's range as VERDIKT_PORT", () => {
  expect(
    new WorktreeEnvironmentDomainService().environmentOf({ base: 4310 }),
  ).toEqual({ VERDIKT_PORT: "4310" });
});
