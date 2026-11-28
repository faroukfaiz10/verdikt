import type { SharedFolders, Task, TaskList } from "@repo/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { useStartMemberSession } from "~/api/team.mutations";
import { useSharedFolders } from "~/api/team.queries";
import { sharedFoldersQuery, taskListQuery } from "~/lib/host-queries";

const host = vi.hoisted(() => ({
  list: vi.fn<() => Promise<unknown>>(),
  sharedFolders: vi.fn<() => Promise<unknown>>(),
  startSession: vi.fn<(input: unknown) => Promise<unknown>>(),
}));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = {
    task: { list: () => host.list() },
    team: {
      sharedFolders: () => host.sharedFolders(),
      startSession: (input: unknown) => host.startSession(input),
    },
  };
  return { orpc: createTanstackQueryUtils(client as never) };
});

const MINE_ID = "0190a4c0-0000-7000-8000-000000000001";
const NEW_ID = "0190a4c0-0000-7000-8000-000000000002";
const SESSION_ID = "0190a4c0-0000-7000-9000-000000000002";
const MEMBER_TASK_ID = "0190a4c0-0000-7000-8000-0000000000c1";
const REPO_ID = "0190a4c0-0000-7000-8000-0000000000aa";

const MINE: Task = {
  id: MINE_ID,
  title: "Dark mode",
  pinned: false,
  sessions: [],
  repoName: "widget",
  branch: null,
  worktree: { status: "ready", path: "/repos/platform", failure: null },
  state: "on",
};

const START = {
  id: NEW_ID,
  prompt: "Check the plan against the code",
  repoId: REPO_ID,
  repoName: "platform",
  session: {
    id: SESSION_ID,
    model: "opus",
    effort: "high",
    permissionMode: "own",
    fastMode: false,
  },
  memberTaskId: MEMBER_TASK_ID,
  memberName: "Léa Moreau",
} as const;

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function taskIds(): string[] {
  return (
    queryClient
      .getQueryData<TaskList>(taskListQuery().queryKey)
      ?.tasks.map(({ id }) => id) ?? []
  );
}

function folders(): SharedFolders["folders"] {
  return (
    queryClient.getQueryData<SharedFolders>(sharedFoldersQuery().queryKey)
      ?.folders ?? []
  );
}

beforeEach(() => {
  for (const mock of Object.values(host)) mock.mockReset();
  host.list.mockReturnValue(new Promise(() => undefined));
  host.sharedFolders.mockReturnValue(new Promise(() => undefined));
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  queryClient.setQueryData<TaskList>(taskListQuery().queryKey, {
    tasks: [MINE],
  });
  queryClient.setQueryData<SharedFolders>(sharedFoldersQuery().queryKey, {
    folders: [],
  });
});

it("shows my new task and its link to the member's task at once, and asks the host to start the session", async () => {
  const answer = Promise.withResolvers<Task>();
  host.startSession.mockReturnValue(answer.promise);
  const { result } = renderHook(() => useStartMemberSession(), { wrapper });

  act(() => {
    result.current.mutate(START);
  });

  await vi.waitFor(() => {
    expect(taskIds()).toEqual([NEW_ID, MINE_ID]);
  });
  const created = queryClient
    .getQueryData<TaskList>(taskListQuery().queryKey)
    ?.tasks.at(0);
  expect(created).toMatchObject({
    title: "Check the plan against the code",
    repoName: "platform",
    worktree: { status: "creating" },
    sessions: [{ id: SESSION_ID }],
  });
  expect(folders()).toEqual([
    { taskId: NEW_ID, memberTaskId: MEMBER_TASK_ID, memberName: "Léa Moreau" },
  ]);
  expect(host.startSession).toHaveBeenCalledWith({
    id: NEW_ID,
    prompt: "Check the plan against the code",
    repoId: REPO_ID,
    session: START.session,
    memberTaskId: MEMBER_TASK_ID,
  });
  await act(async () => {
    answer.resolve({ ...MINE, id: NEW_ID });
    await answer.promise;
  });
  expect(folders()).toHaveLength(1);
});

it("takes the task and the link away when the host refuses", async () => {
  host.startSession.mockRejectedValue(new Error("TEAM.MEMBER_TASK_GONE"));
  const { result } = renderHook(() => useStartMemberSession(), { wrapper });

  await act(async () => {
    await result.current.mutateAsync(START).catch(() => undefined);
  });

  expect(taskIds()).toEqual([MINE_ID]);
  expect(folders()).toEqual([]);
});

it("shows the link once the launch settles when the links were not loaded yet", async () => {
  queryClient.removeQueries({ queryKey: sharedFoldersQuery().queryKey });
  const link = {
    taskId: NEW_ID,
    memberTaskId: MEMBER_TASK_ID,
    memberName: "Léa Moreau",
  };
  host.sharedFolders
    .mockReturnValueOnce(new Promise(() => undefined))
    .mockResolvedValue({ folders: [link] });
  host.startSession.mockResolvedValue({ ...MINE, id: NEW_ID });
  const { result } = renderHook(
    () => {
      useSharedFolders();
      return useStartMemberSession();
    },
    { wrapper },
  );

  await act(async () => {
    await result.current.mutateAsync(START);
  });

  await vi.waitFor(() => {
    expect(folders()).toEqual([link]);
  });
});
