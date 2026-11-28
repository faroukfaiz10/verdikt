import { ORPCError } from "@orpc/client";
import type { TaskList } from "@repo/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { useOpenPath } from "~/hooks/use-open-path";
import { taskListQuery } from "~/lib/host-queries";

const TASK_ID = "0190a4c0-0000-7000-8000-000000000001";
const ZED = { id: "zed", kind: "editor", name: "Zed", hidden: false } as const;
const FINDER = {
  id: "finder",
  kind: "finder",
  name: "Finder",
  hidden: false,
} as const;
const TARGET = { path: "src/auth/login.ts", line: 12, column: 5 };

const host = vi.hoisted(() => ({
  tasks: vi.fn<() => Promise<unknown>>(),
  list: vi.fn<() => Promise<unknown>>(),
  openFile: vi.fn<(input: unknown) => Promise<unknown>>(),
  notify: vi.fn<(code: string, values?: Record<string, string>) => void>(),
}));

vi.mock("~/lib/notify", () => ({ notify: host.notify }));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = {
    task: { list: () => host.tasks(), create: () => host.tasks() },
    openIn: {
      list: () => host.list(),
      openFile: (input: unknown) => host.openFile(input),
    },
  };
  return { orpc: createTanstackQueryUtils(client as never) };
});

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function openPathOfTask() {
  return renderHook(() => useOpenPath(TASK_ID), { wrapper }).result;
}

function listWith(worktree: TaskList["tasks"][number]["worktree"]): TaskList {
  return {
    tasks: [
      {
        id: TASK_ID,
        title: "Fix the login",
        pinned: false,
        sessions: [],
        repoName: "platform",
        branch: null,
        worktree,
        state: "on",
      },
    ],
  };
}

beforeEach(() => {
  host.tasks.mockReset();
  host.tasks.mockReturnValue(new Promise(() => undefined));
  host.list.mockReset();
  host.list.mockResolvedValue({ items: [FINDER, ZED], detected: true });
  host.openFile.mockReset();
  host.openFile.mockResolvedValue({
    outcome: "opened",
    name: "Zed",
    shown: "~/Verdikt/fix-login/src/auth/login.ts",
  });
  host.notify.mockReset();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

it("gives the root of the task's worktree, and none before the task list is read or while the worktree is being made", async () => {
  const result = openPathOfTask();
  expect(result.current.root).toBeNull();

  act(() => {
    queryClient.setQueryData(
      taskListQuery().queryKey,
      listWith({ status: "ready", path: "/w/fix-login", failure: null }),
    );
  });
  await waitFor(() => {
    expect(result.current.root).toBe("/w/fix-login");
  });

  act(() => {
    queryClient.setQueryData(
      taskListQuery().queryKey,
      listWith({ status: "creating", path: null, failure: null }),
    );
  });
  await waitFor(() => {
    expect(result.current.root).toBeNull();
  });
});

it("names no destination before the Open in list is read, then the default editor", async () => {
  const list = Promise.withResolvers<unknown>();
  host.list.mockReturnValue(list.promise);
  const result = openPathOfTask();

  expect(result.current.destinationOf(TARGET)).toBeUndefined();
  list.resolve({ items: [FINDER, ZED], detected: true });

  await waitFor(() => {
    expect(result.current.destinationOf(TARGET)).toBe("Zed");
  });
});

it("opens the file of the task by its path alone, then says which file opened where", async () => {
  const result = openPathOfTask();

  act(() => {
    result.current.open(TARGET);
  });

  await waitFor(() => {
    expect(host.notify).toHaveBeenCalledWith("OPEN_IN.FILE_OPENED", {
      file: "login.ts",
      name: "Zed",
      target: "~/Verdikt/fix-login/src/auth/login.ts",
    });
  });
  expect(host.openFile).toHaveBeenCalledExactlyOnceWith({
    taskId: TASK_ID,
    path: "src/auth/login.ts",
  });
});

it("shows the path as written when the host does not say where the file is", async () => {
  host.openFile.mockResolvedValue({
    outcome: "opened",
    name: null,
    shown: null,
  });
  const result = openPathOfTask();
  await waitFor(() => {
    expect(result.current.destinationOf(TARGET)).toBe("Zed");
  });

  act(() => {
    result.current.open(TARGET);
  });

  await waitFor(() => {
    expect(host.notify).toHaveBeenCalledWith("OPEN_IN.FILE_OPENED", {
      file: "login.ts",
      name: "Zed",
      target: "src/auth/login.ts",
    });
  });
});

it("says the path is not in this task when the host finds no such file", async () => {
  host.openFile.mockResolvedValue({
    outcome: "not-found",
    name: null,
    shown: null,
  });
  const result = openPathOfTask();

  act(() => {
    result.current.open(TARGET);
  });

  await waitFor(() => {
    expect(host.notify).toHaveBeenCalledWith("OPEN_IN.FILE_NOT_FOUND", {
      path: "src/auth/login.ts",
    });
  });
});

it("says what the host refused, with the editor it meant to use", async () => {
  host.openFile.mockRejectedValue(new ORPCError("OPEN_IN.APP_MISSING"));
  const result = openPathOfTask();
  await waitFor(() => {
    expect(result.current.destinationOf(TARGET)).toBe("Zed");
  });

  act(() => {
    result.current.open(TARGET);
  });

  await waitFor(() => {
    expect(host.notify).toHaveBeenCalledWith("OPEN_IN.APP_MISSING", {
      name: "Zed",
    });
  });
});

it("says something unexpected happened when the failure has no code", async () => {
  host.openFile.mockRejectedValue(new Error("boom"));
  const result = openPathOfTask();
  await waitFor(() => {
    expect(result.current.destinationOf(TARGET)).toBe("Zed");
  });

  act(() => {
    result.current.open(TARGET);
  });

  await waitFor(() => {
    expect(host.notify).toHaveBeenCalledWith("UNEXPECTED", { name: "Zed" });
  });
});
