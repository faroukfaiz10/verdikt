import {
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { TaskResponseDto } from "@repo/core/modules/task/task.service";
import { TaskService } from "@repo/core/modules/task/task.service";
import { StartMemberSessionCommand } from "@repo/core/modules/team/commands/start-member-session/start-member-session.command";
import { ListSharedFoldersQuery } from "@repo/core/modules/team/queries/list-shared-folders/list-shared-folders.query";
import {
  fakeSharedFolderDiskOf,
  firstSessionOf,
  realDisks,
} from "@repo/core/test-utils/task-creation-testing";
import {
  bootTeam,
  connectTeam,
  pullTheirs,
  shelveTheirDocument,
  type TeamBed,
  theirDocument,
  theirTask,
  theirTaskId,
} from "@repo/core/test-utils/team-testing";
import { afterEach, describe, expect, it, vi } from "vitest";

const MY_TASK = "0190a3c2-7b1e-7c00-8000-000000000101";

const PLAN = "# Their plan\n\nShip the sync.\n";

const READ_ONLY = 0o444;

const PERMISSIONS = 0o777;

async function repoIdOf(bed: TeamBed): Promise<string> {
  const repo = await bed.addRepo({ root: "/code/platform" });
  return repo.id;
}

interface Start {
  repoId: string;
  memberTaskId?: string;
}

function start(
  bed: TeamBed,
  { repoId, memberTaskId = theirTaskId(1) }: Start,
): Promise<TaskResponseDto> {
  return bed.commands.execute(
    new StartMemberSessionCommand({
      task: {
        id: MY_TASK,
        prompt: "Review their plan",
        repoId,
        session: firstSessionOf(MY_TASK),
      },
      memberTaskId,
    }),
  );
}

async function linkedTaskIds(bed: TeamBed): Promise<string[]> {
  const { folders } = await bed.queries.execute(new ListSharedFoldersQuery());
  return folders.map(({ taskId }) => taskId);
}

describe("StartMemberSessionCommand", () => {
  let directory: string;
  let bed: TeamBed;

  afterEach(async () => {
    vi.restoreAllMocks();
    await bed.module.close();
    await rm(directory, { recursive: true, force: true });
  });

  async function booted(
    overrides: Parameters<typeof bootTeam>[0]["overrides"] = [],
  ): Promise<string> {
    directory = await realpath(
      await mkdtemp(join(tmpdir(), "verdikt-member-session-")),
    );
    bed = await bootTeam({ directory, overrides });
    await connectTeam(bed);
    return repoIdOf(bed);
  }

  it("links my new task to their task, and starts its worktree with a copy of their documents", async () => {
    const repoId = await booted();
    const plan = await shelveTheirDocument(bed, {
      index: 1,
      text: PLAN,
      path: ".verdikt/tasks/ship-the-sync/plan.md",
    });
    await pullTheirs(bed, { tasks: [theirTask(1)], documents: [plan] });

    await expect(start(bed, { repoId })).resolves.toMatchObject({
      id: MY_TASK,
      worktree: { status: "ready" },
    });

    await expect(
      bed.queries.execute(new ListSharedFoldersQuery()),
    ).resolves.toEqual({
      folders: [
        { taskId: MY_TASK, memberTaskId: theirTaskId(1), memberName: "Grace" },
      ],
    });
    const [write] = fakeSharedFolderDiskOf(bed.module).writes;
    expect(write?.content.folder).toBe(theirTaskId(1));
    expect(
      write?.content.files.map(({ path, content }) => ({
        path,
        text: new TextDecoder().decode(content),
      })),
    ).toEqual([{ path: "plan.md", text: PLAN }]);
    expect(write?.content.kept).toEqual([]);
  });

  it("keeps the copy of a document the server cannot give yet", async () => {
    const repoId = await booted();
    await pullTheirs(bed, {
      tasks: [theirTask(1)],
      documents: [theirDocument(1, { path: "docs/notes.md" })],
    });

    await start(bed, { repoId });

    expect(
      fakeSharedFolderDiskOf(bed.module).writes.map(({ content }) => content),
    ).toEqual([
      { folder: theirTaskId(1), files: [], kept: ["repo/docs/notes.md"] },
    ]);
  });

  it("refuses with TEAM.MEMBER_TASK_GONE a task no longer on this Mac, and links nothing", async () => {
    const repoId = await booted();

    await expect(
      start(bed, { repoId, memberTaskId: theirTaskId(9) }),
    ).rejects.toMatchObject({
      code: "TEAM.MEMBER_TASK_GONE",
    });

    await expect(linkedTaskIds(bed)).resolves.toEqual([]);
    await expect(bed.module.get(TaskService).summaries()).resolves.toEqual([]);
  });

  it("refuses with TEAM.MEMBER_TASK_GONE a task its member archived, and links nothing", async () => {
    const repoId = await booted();
    bed.clock.set(new Date("2026-11-10T09:00:00.000Z"));
    await pullTheirs(bed, {
      tasks: [theirTask(1, { archivedAt: "2026-11-03T09:00:00.000Z" })],
    });

    await expect(start(bed, { repoId })).rejects.toMatchObject({
      code: "TEAM.MEMBER_TASK_GONE",
    });

    await expect(linkedTaskIds(bed)).resolves.toEqual([]);
    await expect(bed.module.get(TaskService).summaries()).resolves.toEqual([]);
  });

  it("links nothing when my task cannot be created", async () => {
    await booted();
    await pullTheirs(bed, { tasks: [theirTask(1)] });

    await expect(start(bed, { repoId: "an-unknown-repo" })).rejects.toThrow(
      /./u,
    );

    await expect(linkedTaskIds(bed)).resolves.toEqual([]);
  });

  it("puts the read only copies on this Mac's disk before the worktree is ready", async () => {
    const repoId = await booted(
      realDisks(join(tmpdir(), "verdikt-unused-kept-documents")),
    );
    const plan = await shelveTheirDocument(bed, {
      index: 1,
      text: PLAN,
      path: ".verdikt/tasks/ship-the-sync/plan.md",
    });
    await pullTheirs(bed, { tasks: [theirTask(1)], documents: [plan] });

    const created = await start(bed, { repoId });

    const path = created.worktree?.path ?? "";
    const shared = join(path, ".verdikt", "shared");
    await expect(readdir(shared)).resolves.toEqual(
      expect.arrayContaining([".gitignore", theirTaskId(1)]),
    );
    await expect(readFile(join(shared, ".gitignore"), "utf8")).resolves.toBe(
      "*\n",
    );
    const copy = join(shared, theirTaskId(1), "plan.md");
    await expect(readFile(copy, "utf8")).resolves.toBe(PLAN);
    expect((await stat(copy)).mode & PERMISSIONS).toBe(READ_ONLY);
    await rm(path, { recursive: true, force: true });
  });
});
