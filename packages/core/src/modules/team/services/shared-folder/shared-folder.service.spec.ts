import { mkdtemp, readdir, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { EventBus } from "@nestjs/cqrs";
import { ServerStateChangedEvent } from "@repo/core/modules/server/domain/server/server-state-changed.event";
import { TaskStateChangedEvent } from "@repo/core/modules/task/domain/task/task-state-changed.event";
import type { TaskResponseDto } from "@repo/core/modules/task/task.service";
import { StartMemberSessionCommand } from "@repo/core/modules/team/commands/start-member-session/start-member-session.command";
import {
  SHARED_FOLDER_REPOSITORY,
  type SharedFolderRepositoryPort,
} from "@repo/core/modules/team/database/shared-folder/shared-folder.repository.port";
import { MemberDocumentService } from "@repo/core/modules/team/services/member-document/member-document.service";
import { SharedFolderService } from "@repo/core/modules/team/services/shared-folder/shared-folder.service";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";
import {
  fakeSharedFolderDiskOf,
  firstSessionOf,
  realDisks,
} from "@repo/core/test-utils/task-creation-testing";
import {
  bootTeam,
  breakMemberTaskReads,
  connectTeam,
  pullTheirs,
  shelveTheirDocument,
  type TeamBed,
  theirTask,
  theirTaskId,
} from "@repo/core/test-utils/team-testing";
import { afterEach, describe, expect, it, type MockInstance, vi } from "vitest";

const MY_TASK = "0190a3c2-7b1e-7c00-8000-000000000101";

const OTHER_TASK = "0190a3c2-7b1e-7c00-8000-000000000102";

const TASK_FOLDER = ".verdikt/tasks/ship-the-sync";

interface Shelved {
  text: string;
  path?: string;
  index?: number;
}

type Work = MockInstance<(...args: never[]) => Promise<void>>;

describe("SharedFolderService", () => {
  let directory: string;
  let bed: TeamBed;
  let works: Work[];
  let edits = 0;

  afterEach(async () => {
    vi.restoreAllMocks();
    await bed.module.close();
    await rm(directory, { recursive: true, force: true });
  });

  async function booted(
    overrides: Parameters<typeof bootTeam>[0]["overrides"] = [],
  ): Promise<string> {
    directory = await realpath(
      await mkdtemp(join(tmpdir(), "verdikt-shared-folder-")),
    );
    bed = await bootTeam({ directory, overrides });
    await connectTeam(bed);
    const folders = bed.module.get(SharedFolderService);
    works = [
      vi.spyOn(folders, "rewrite"),
      vi.spyOn(folders, "retry"),
      vi.spyOn(folders, "restored"),
    ];
    const repo = await bed.addRepo({ root: join(directory, "platform") });
    return repo.id;
  }

  async function settled(): Promise<void> {
    for (;;) {
      const running = works.flatMap((work) =>
        work.mock.results.map(({ value }) => value),
      );
      await Promise.all(running);
      const after = works.flatMap((work) => work.mock.results);
      if (after.length === running.length) {
        return;
      }
    }
  }

  async function shelved({
    text,
    path = "plan.md",
    index = 1,
  }: Shelved): Promise<Record<string, unknown>> {
    edits += 1;
    const document = await shelveTheirDocument(bed, {
      index,
      text,
      path: `${TASK_FOLDER}/${path}`,
    });
    return {
      ...document,
      updatedAt: new Date(Date.UTC(2026, 10, 4, 9, edits)).toISOString(),
    };
  }

  async function pulled(documents: Record<string, unknown>[]): Promise<void> {
    await pullTheirs(bed, { tasks: [theirTask(1)], documents });
    await settled();
  }

  async function started(
    repoId: string,
    taskId = MY_TASK,
  ): Promise<TaskResponseDto> {
    const created = await bed.commands.execute(
      new StartMemberSessionCommand({
        task: {
          id: taskId,
          prompt: "Review their plan",
          repoId,
          session: firstSessionOf(taskId),
        },
        memberTaskId: theirTaskId(1),
      }),
    );
    await settled();
    return created;
  }

  function writes() {
    return fakeSharedFolderDiskOf(bed.module).writes;
  }

  function texts(index: number): Record<string, string> {
    const write = writes()[index];
    return Object.fromEntries(
      (write?.content.files ?? []).map(({ path, content }) => [
        path,
        new TextDecoder().decode(content),
      ]),
    );
  }

  it("rewrites the folder with the new content when a pull changes one of its documents", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "first plan" })]);
    await started(repoId);

    await pulled([await shelved({ text: "second plan" })]);

    expect(writes()).toHaveLength(2);
    expect(writes()[1]?.content.folder).toBe(theirTaskId(1));
    expect(texts(1)).toEqual({ "plan.md": "second plan" });
  });

  it("adds a document the pull adds, and leaves out one it removes", async () => {
    const repoId = await booted();
    const plan = await shelved({ text: "the plan" });
    await pulled([plan]);
    await started(repoId);

    const notes = await shelved({ text: "notes", path: "notes.md", index: 2 });
    await pulled([plan, notes]);
    expect(texts(1)).toEqual({ "plan.md": "the plan", "notes.md": "notes" });

    await pulled([{ ...plan, deletedAt: "2026-11-05T09:00:00.000Z" }, notes]);
    expect(texts(2)).toEqual({ "notes.md": "notes" });
    expect(writes()[2]?.content.kept).toEqual([]);
  });

  it("writes nothing when a pull changes none of the documents", async () => {
    const repoId = await booted();
    const plan = await shelved({ text: "the plan" });
    await pulled([plan]);
    await started(repoId);
    await pulled([await shelved({ text: "a new plan" })]);

    bed.team.touched([theirTaskId(1)]);
    await settled();

    expect(writes()).toHaveLength(2);
  });

  it("reads nothing for a task no folder of mine comes from", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    const reads = vi.spyOn(
      bed.module.get(MemberDocumentService),
      "bytesOfDocument",
    );

    await pullTheirs(bed, { tasks: [theirTask(2)] });
    await settled();

    expect(reads).not.toHaveBeenCalled();
    expect(writes()).toHaveLength(1);
  });

  it("rewrites every folder when the whole board is sent again", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    const mine = await started(repoId);
    const other = await started(repoId, OTHER_TASK);
    const before = writes().length;

    await bed.module.get(SharedFolderService).rewrite(null);
    await settled();

    const rewritten = writes()
      .slice(before)
      .map(({ worktreePath }) => worktreePath);
    expect(rewritten).toHaveLength(2);
    expect(rewritten).toEqual(
      expect.arrayContaining([mine.worktree?.path, other.worktree?.path]),
    );
  });

  it("writes two close pulls in order, the last one winning", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "first plan" })]);
    await started(repoId);
    const second = await shelved({ text: "second plan" });
    const third = await shelved({ text: "third plan" });

    const pulls = [
      pullTheirs(bed, { tasks: [theirTask(1)], documents: [second] }),
      pullTheirs(bed, { tasks: [theirTask(1)], documents: [third] }),
    ];
    await Promise.all(pulls);
    await settled();

    expect(texts(writes().length - 1)).toEqual({ "plan.md": "third plan" });
  });

  it("keeps the copy the server cannot give yet, and writes it once the server is back", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    const unavailable = vi
      .spyOn(bed.module.get(MemberDocumentService), "bytesOfDocument")
      .mockResolvedValue(null);
    await pulled([await shelved({ text: "a new plan" })]);
    expect(writes()[1]?.content).toMatchObject({
      files: [],
      kept: ["plan.md"],
    });

    unavailable.mockRestore();
    bed.module.get(EventBus).publish(new ServerStateChangedEvent(true));
    await settled();

    expect(writes()).toHaveLength(3);
    expect(texts(2)).toEqual({ "plan.md": "a new plan" });
  });

  it("reads nothing when the server comes back and no folder waits for it", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    const reads = vi.spyOn(
      bed.module.get(MemberDocumentService),
      "bytesOfDocument",
    );

    bed.module.get(EventBus).publish(new ServerStateChangedEvent(true));
    await settled();

    expect(reads).not.toHaveBeenCalled();
  });

  it("rewrites the folder of a task that turns on, even with no document changed", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    await pulled([await shelved({ text: "a new plan" })]);

    bed.module.get(EventBus).publish(new TaskStateChangedEvent(MY_TASK, "on"));
    await settled();

    expect(writes()).toHaveLength(3);
    expect(texts(2)).toEqual({ "plan.md": "a new plan" });
  });

  it("rewrites the folder of a task that turns on while a pass is still writing it", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    const worktrees = bed.module.get(WorktreeService);
    const write = worktrees.writeSharedFolder.bind(worktrees);
    const inFlight = Promise.withResolvers<void>();
    const gate = Promise.withResolvers<void>();
    vi.spyOn(worktrees, "writeSharedFolder").mockImplementationOnce(
      async (input) => {
        inFlight.resolve();
        await gate.promise;
        return write(input);
      },
    );

    const pull = pullTheirs(bed, {
      tasks: [theirTask(1)],
      documents: [await shelved({ text: "a new plan" })],
    });
    await inFlight.promise;
    bed.module.get(EventBus).publish(new TaskStateChangedEvent(MY_TASK, "on"));
    gate.resolve();
    await pull;
    await settled();

    expect(writes()).toHaveLength(3);
    expect(texts(2)).toEqual({ "plan.md": "a new plan" });
  });

  it("writes the earlier content again after a write that failed halfway", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    await pulled([await shelved({ text: "a new plan" })]);
    vi.spyOn(
      bed.module.get(WorktreeService),
      "writeSharedFolder",
    ).mockRejectedValueOnce(new Error("disk full"));
    await pulled([await shelved({ text: "the plan" })]);

    await pulled([await shelved({ text: "a new plan" })]);

    expect(writes()).toHaveLength(3);
    expect(texts(2)).toEqual({ "plan.md": "a new plan" });
  });

  it("reads nothing while the server goes away, and keeps the copy waiting for its return", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    const reads = vi
      .spyOn(bed.module.get(MemberDocumentService), "bytesOfDocument")
      .mockResolvedValue(null);
    await pulled([await shelved({ text: "a new plan" })]);
    reads.mockClear();

    bed.module.get(EventBus).publish(new ServerStateChangedEvent(false));
    await settled();

    expect(reads).not.toHaveBeenCalled();
  });

  it("keeps the copy waiting when its link cannot be read as the server comes back", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    const unavailable = vi
      .spyOn(bed.module.get(MemberDocumentService), "bytesOfDocument")
      .mockResolvedValue(null);
    await pulled([await shelved({ text: "a new plan" })]);
    unavailable.mockRestore();
    const links = bed.module.get<symbol, SharedFolderRepositoryPort>(
      SHARED_FOLDER_REPOSITORY,
    );
    vi.spyOn(links, "getById").mockRejectedValueOnce(new Error("locked"));
    const events = bed.module.get(EventBus);

    events.publish(new ServerStateChangedEvent(true));
    await settled();
    expect(writes()).toHaveLength(2);

    events.publish(new ServerStateChangedEvent(true));
    await settled();
    expect(texts(2)).toEqual({ "plan.md": "a new plan" });
  });

  it("stops waiting for the copy of a task that left this Mac", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    vi.spyOn(
      bed.module.get(MemberDocumentService),
      "bytesOfDocument",
    ).mockResolvedValue(null);
    await pulled([await shelved({ text: "a new plan" })]);
    await pullTheirs(bed, {
      tasks: [theirTask(1, { deletedAt: "2026-11-05T09:00:00.000Z" })],
    });
    await settled();
    const links = bed.module.get<symbol, SharedFolderRepositoryPort>(
      SHARED_FOLDER_REPOSITORY,
    );
    const lookups = vi.spyOn(links, "getById");

    bed.module.get(EventBus).publish(new ServerStateChangedEvent(true));
    await settled();

    expect(lookups).not.toHaveBeenCalled();
    expect(writes()).toHaveLength(2);
  });

  it("writes nothing for a task that turns off, or turns on with no folder", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    const events = bed.module.get(EventBus);

    events.publish(new TaskStateChangedEvent(MY_TASK, "off"));
    events.publish(new TaskStateChangedEvent(OTHER_TASK, "on"));
    await settled();

    expect(writes()).toHaveLength(1);
  });

  it("writes nothing, without an error, while the worktree is not ready", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    const written = vi
      .spyOn(bed.module.get(WorktreeService), "writeSharedFolder")
      .mockResolvedValue(null);

    bed.module.get(EventBus).publish(new TaskStateChangedEvent(MY_TASK, "on"));
    await settled();

    expect(written).toHaveBeenCalledTimes(1);
    expect(writes()).toHaveLength(1);
  });

  it("leaves the folder as it is when their task leaves this Mac", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);

    await pullTheirs(bed, {
      tasks: [theirTask(1, { deletedAt: "2026-11-05T09:00:00.000Z" })],
    });
    await settled();

    expect(writes()).toHaveLength(1);
  });

  it("writes nothing, and rejects nothing, while their task or my links cannot be read", async () => {
    const repoId = await booted();
    await pulled([await shelved({ text: "the plan" })]);
    await started(repoId);
    const links = bed.module.get<symbol, SharedFolderRepositoryPort>(
      SHARED_FOLDER_REPOSITORY,
    );
    breakMemberTaskReads(bed.module);
    vi.spyOn(links, "getById").mockRejectedValue(new Error("locked"));

    await pulled([await shelved({ text: "a new plan" })]);
    vi.spyOn(links, "findAll").mockRejectedValue(new Error("locked"));
    bed.team.touched([theirTaskId(1)]);
    bed.module.get(EventBus).publish(new TaskStateChangedEvent(MY_TASK, "on"));
    await settled();
    expect(writes()).toHaveLength(1);

    vi.restoreAllMocks();
    await bed.module.get(SharedFolderService).rewrite([theirTaskId(1)]);
    expect(texts(1)).toEqual({ "plan.md": "a new plan" });
  });

  it("puts the new state of the folder on this Mac's disk after a pull removes one document and changes another", async () => {
    const repoId = await booted(
      realDisks(join(tmpdir(), "verdikt-unused-kept-documents")),
    );
    const plan = await shelved({ text: "the plan" });
    const notes = await shelved({ text: "notes", path: "notes.md", index: 2 });
    await pulled([plan, notes]);
    const created = await started(repoId);
    const folder = join(
      created.worktree?.path ?? "",
      ".verdikt",
      "shared",
      theirTaskId(1),
    );
    await expect(readdir(folder)).resolves.toEqual(
      expect.arrayContaining(["plan.md", "notes.md"]),
    );

    await pulled([
      await shelved({ text: "the plan, changed" }),
      { ...notes, deletedAt: "2026-11-05T09:00:00.000Z" },
    ]);

    await expect(readdir(folder)).resolves.toEqual(["plan.md"]);
    await expect(readFile(join(folder, "plan.md"), "utf8")).resolves.toBe(
      "the plan, changed",
    );
    await rm(created.worktree?.path ?? "", { recursive: true, force: true });
  });
});
