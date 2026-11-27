import { AddRepoCommand } from "@repo/core/modules/repo/commands/add-repo/add-repo.command";
import { ListReposQuery } from "@repo/core/modules/repo/queries/list-repos/list-repos.query";
import {
  bootTaskCreation,
  type TaskCreationBed,
} from "@repo/core/test-utils/task-creation-testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

describe("ListReposQueryHandler", () => {
  let bed: TaskCreationBed;

  beforeEach(async () => {
    bed = await bootTaskCreation();
  });

  afterEach(async () => {
    await bed.module.close();
  });

  it("lists no repo before one is added", async () => {
    await expect(bed.queries.execute(new ListReposQuery())).resolves.toEqual({
      repos: [],
    });
  });

  it("lists the repos by name, each with the first name its branches start with", async () => {
    bed.git.addRepository({ root: "/code/widget", userName: "Grace Hopper" });
    bed.git.addRepository({ root: "/code/docs", userName: null });
    bed.disk.userName = "jdoe";
    for (const root of ["/code/widget", "/code/docs"]) {
      bed.picker.answer(root);
      await bed.commands.execute(new AddRepoCommand());
    }

    const { repos } = await bed.queries.execute(new ListReposQuery());

    expect(repos.map(({ name, firstName }) => ({ name, firstName }))).toEqual([
      { name: "docs", firstName: "jdoe" },
      { name: "widget", firstName: "grace" },
    ]);
  });
});
