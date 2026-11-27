import { spawnSync } from "node:child_process";
import {
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ofType } from "@nestjs/cqrs";
import { InMemorySharedFolderDiskAdapter } from "@repo/core/modules/worktree/adapters/shared-folder-disk/in-memory-shared-folder-disk.adapter";
import {
  SHARED_FOLDER_DISK_PORT,
  type SharedFolderContent,
} from "@repo/core/modules/worktree/adapters/shared-folder-disk/shared-folder-disk.port";
import { WorktreeReadyEvent } from "@repo/core/modules/worktree/domain/worktree/worktree-ready.event";
import {
  SHARED_FOLDER_WAIT_MS,
  type SharedFolderProvider,
} from "@repo/core/modules/worktree/services/worktree-shared-folder/worktree-shared-folder.service";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";
import {
  bootRealProcessService,
  type RealProcessBed,
} from "@repo/core/test-utils/process-testing";
import {
  bootTaskCreation,
  realGitAndDisk,
  type TaskCreationBed,
} from "@repo/core/test-utils/task-creation-testing";
import { afterEach, describe, expect, it, vi } from "vitest";

const FOLDER = "0193f5a0-7c1e-7a00-8000-000000000001";

const TASK_ID = "0190a3c2-7b1e-7c00-8000-000000000001";

const READ_ONLY = 0o444;

const PERMISSIONS = 0o777;

function sharedContent(text = "# Their plan"): SharedFolderContent {
  return {
    folder: FOLDER,
    files: [{ path: "plan.md", content: new TextEncoder().encode(text) }],
    kept: [],
  };
}

function kept(): Promise<void> {
  return Promise.resolve();
}

interface Creation {
  repoId: string;
  root: string;
  sharedFolder: SharedFolderProvider;
}

function createInput({ repoId, root, sharedFolder }: Creation) {
  return {
    taskId: TASK_ID,
    repoId,
    repoRoot: root,
    repoName: "platform",
    title: "Fix the login",
    prompt: "Fix the login",
    sharedFolder,
  };
}

describe("WorktreeService and the shared folder, on fakes", () => {
  let bed: TaskCreationBed;

  afterEach(async () => {
    vi.useRealTimers();
    await bed.module.close();
  });

  async function created(sharedFolder: SharedFolderProvider) {
    bed = await bootTaskCreation();
    const repo = await bed.addRepo({ root: "/code/platform" });
    return bed.module
      .get(WorktreeService)
      .create(
        createInput({ repoId: repo.id, root: "/code/platform", sharedFolder }),
        kept,
      );
  }

  function shared(): InMemorySharedFolderDiskAdapter {
    const disk = bed.module.get<symbol, unknown>(SHARED_FOLDER_DISK_PORT);
    if (!(disk instanceof InMemorySharedFolderDiskAdapter)) {
      throw new TypeError("the bed does not run the fake shared folder disk");
    }
    return disk;
  }

  it.each([
    {
      name: "throws",
      provider: () => Promise.reject(new Error("the server is gone")),
    },
    { name: "gives nothing", provider: () => Promise.resolve(null) },
  ])(
    "leaves the worktree ready when the shared folder $name",
    async ({ provider }) => {
      const view = await created(provider);

      expect(view.status).toBe("ready");
      expect(shared().writes).toEqual([]);
    },
  );

  it("leaves the worktree ready, and says why, when the shared folder cannot be written", async () => {
    const view = await created(() =>
      Promise.resolve({ ...sharedContent(), folder: ".." }),
    );

    expect(view.status).toBe("ready");
    expect(shared().writes).toEqual([]);
    expect(bed.logger.messages("warn")).toContain(
      "the shared folder could not be written",
    );
  });

  it("leaves the worktree ready without its shared folder when the reading takes longer than its bound", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    bed = await bootTaskCreation();
    const repo = await bed.addRepo({ root: "/code/platform" });

    const making = bed.module.get(WorktreeService).create(
      createInput({
        repoId: repo.id,
        root: "/code/platform",
        sharedFolder: () =>
          new Promise<SharedFolderContent | null>(() => undefined),
      }),
      kept,
    );
    await vi.advanceTimersByTimeAsync(SHARED_FOLDER_WAIT_MS);

    await expect(making).resolves.toMatchObject({ status: "ready" });
    expect(shared().writes).toEqual([]);
  });

  it("writes a shared folder into a ready worktree", async () => {
    const view = await created(() => Promise.resolve(null));

    await expect(
      bed.module
        .get(WorktreeService)
        .writeSharedFolder({ taskId: TASK_ID, content: sharedContent() }),
    ).resolves.toEqual({ written: 1, removed: 0 });

    expect(shared().shown(view.path ?? "")).toMatchObject({
      [`${FOLDER}/plan.md`]: "# Their plan",
    });
  });

  it("writes nothing into a worktree that is not ready", async () => {
    bed = await bootTaskCreation();

    await expect(
      bed.module
        .get(WorktreeService)
        .writeSharedFolder({ taskId: TASK_ID, content: sharedContent() }),
    ).resolves.toBeNull();
    expect(shared().writes).toEqual([]);
  });
});

const SETUP_ENV = {
  PATH: process.env.PATH ?? "/usr/bin:/bin",
  HOME: process.env.HOME ?? tmpdir(),
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
};

function git(cwd: string, ...args: string[]): string {
  const result = spawnSync("git", args, { cwd, env: SETUP_ENV });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${String(result.stderr)}`);
  }
  return String(result.stdout);
}

describe("WorktreeService and the shared folder, on this Mac's git and disk", () => {
  let processes: RealProcessBed;
  let bed: TaskCreationBed;
  let top: string;

  afterEach(async () => {
    await bed.module.close();
    await processes.close();
    await rm(top, { recursive: true, force: true });
  });

  it("puts the read only copies and their .gitignore on the disk before the worktree is ready, and git ignores them", async () => {
    top = await realpath(await mkdtemp(join(tmpdir(), "verdikt-shared-")));
    const root = join(top, "platform");
    git(top, "init", "--quiet", "--initial-branch=main", root);
    await writeFile(join(root, "README.md"), "# Platform\n");
    git(root, "add", "README.md");
    git(root, "commit", "--quiet", "-m", "first");
    processes = await bootRealProcessService();
    bed = await bootTaskCreation({
      overrides: realGitAndDisk({
        processes: processes.service,
        path: SETUP_ENV.PATH,
        keptDocuments: join(top, "archived-documents"),
      }),
    });
    const repoId = await bed.seedRepo(root);
    const seen: Promise<string[]>[] = [];
    bed.events.pipe(ofType(WorktreeReadyEvent)).subscribe((event) => {
      seen.push(
        readdir(join(event.worktreePath, ".verdikt", "shared", FOLDER)),
      );
    });

    const view = await bed.module.get(WorktreeService).create(
      createInput({
        repoId,
        root,
        sharedFolder: () => Promise.resolve(sharedContent()),
      }),
      kept,
    );

    expect(view.status).toBe("ready");
    await expect(Promise.all(seen)).resolves.toEqual([["plan.md"]]);
    const path = view.path ?? "";
    const copy = join(path, ".verdikt", "shared", FOLDER, "plan.md");
    await expect(readFile(copy, "utf8")).resolves.toBe("# Their plan");
    expect((await stat(copy)).mode & PERMISSIONS).toBe(READ_ONLY);
    expect(git(path, "status", "--porcelain", "--", ".verdikt/shared")).toBe(
      "",
    );
    git(root, "worktree", "remove", "--force", "--force", path);
    await expect(readdir(path)).rejects.toThrow(/ENOENT/u);
  });
});
