import type { Session, Task, TaskList } from "@repo/sdk";
import type { QuitAnswer, QuitSubject } from "@repo/sdk/electron-bridge";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import type * as Container from "~/features/session-status/quit-confirm.container";
import type * as SessionStatuses from "~/hooks/use-session-statuses";
import type * as HostQueries from "~/lib/host-queries";

let container: typeof Container;
let hooks: typeof SessionStatuses;
let queries: typeof HostQueries;

const host = vi.hoisted(() => ({
  answers: [] as QuitAnswer[],
  requests: new Set<(subject: QuitSubject) => void>(),
  list: { tasks: [] } as TaskList,
}));

const DIALOG = "~/features/session-status/components/quit-confirm-dialog";

function dialogLoadsWhen(loaded: Promise<unknown>): void {
  vi.doMock(DIALOG, async (importOriginal) => {
    await loaded;
    return importOriginal();
  });
}

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = {
    team: { documentPath: () => Promise.resolve({ path: null }) },
    task: {
      list: () => Promise.resolve(host.list),
      create: () => Promise.resolve(null),
    },
  };
  return {
    hostPlatform: "darwin",
    orpc: createTanstackQueryUtils(client as never),
    answerQuit: (answer: QuitAnswer) => {
      host.answers.push(answer);
    },
    onQuitRequest: (listener: (subject: QuitSubject) => void) => {
      host.requests.add(listener);
      return () => {
        host.requests.delete(listener);
      };
    },
  };
});

const AT = "2026-11-16T10:00:00.000Z";
const DIALOG_LOAD_MS = 50;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function session(index: number, status: Session["status"]): Session {
  return {
    id: `0190a4c0-0000-7000-9000-00000000000${String(index)}`,
    title: `Session ${String(index)}`,
    status,
    markedUnread: false,
    state: "on",
    lastActiveAt: AT,
    conversationMissing: false,
  };
}

function task(index: number, sessions: Session[]): Task {
  return {
    id: `0190a4c0-0000-7000-8000-00000000000${String(index)}`,
    title: `Task ${String(index)}`,
    pinned: false,
    sessions,
    repoName: null,
    branch: null,
    worktree: null,
    state: "on",
  };
}

function show(list: TaskList | null) {
  const queryClient = new QueryClient();
  if (list !== null) {
    host.list = list;
    queryClient.setQueryData(queries.taskListQuery().queryKey, list);
  }
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <container.QuitConfirmContainer />
      </QueryClientProvider>,
    ),
  };
}

function requestQuit(subject: QuitSubject = "app"): void {
  act(() => {
    for (const listener of host.requests) {
      listener(subject);
    }
  });
}

beforeEach(async () => {
  vi.resetModules();
  container = await import("~/features/session-status/quit-confirm.container");
  hooks = await import("~/hooks/use-session-statuses");
  queries = await import("~/lib/host-queries");
  host.answers.length = 0;
  host.requests.clear();
  host.list = { tasks: [] };
  vi.doUnmock(DIALOG);
});

it("answers quit at once when no session is working, and shows nothing", () => {
  show({
    tasks: [task(1, [session(1, "idle"), session(2, "needs-input")])],
  });

  requestQuit();

  expect(host.answers).toEqual(["quit"]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("answers quit at once before the task list is known", () => {
  show(null);

  requestQuit();

  expect(host.answers).toEqual(["quit"]);
});

it("asks about the sessions working by their live status, not the listed one, marked unread or not", async () => {
  show({
    tasks: [
      task(1, [session(1, "idle"), session(2, "working")]),
      task(2, [session(3, "idle")]),
    ],
  });
  const actions = renderHook(() => hooks.useSessionStatusActions()).result
    .current;
  act(() => {
    actions.replace([
      {
        sessionId: session(1, "idle").id,
        status: "working",
        markedUnread: true,
      },
      { sessionId: session(2, "idle").id, status: "idle", markedUnread: false },
      {
        sessionId: session(3, "idle").id,
        status: "working",
        markedUnread: false,
      },
    ]);
  });

  requestQuit();

  const dialog = await screen.findByRole("dialog", { name: "Quit Verdikt" });
  expect(host.answers).toEqual(["asking"]);
  expect(dialog).toHaveTextContent("Quit while 2 agents are working?");
  expect(dialog).toHaveTextContent("Session 1Task 1");
  expect(dialog).toHaveTextContent("Session 3Task 2");
  expect(dialog).not.toHaveTextContent("Session 2");
});

it("says it is asking only once the dialog is shown", async () => {
  const loaded = Promise.withResolvers<undefined>();
  dialogLoadsWhen(loaded.promise);
  show({ tasks: [task(1, [session(1, "working")])] });

  requestQuit();
  await act(() => sleep(DIALOG_LOAD_MS));
  expect(host.answers).toEqual([]);

  loaded.resolve(undefined);
  await screen.findByRole("dialog");
  expect(host.answers).toEqual(["asking"]);
});

it("never says it is asking when the dialog does not arrive, so the app quits on its own", async () => {
  dialogLoadsWhen(new Promise(() => undefined));
  show({ tasks: [task(1, [session(1, "working")])] });

  requestQuit();
  await act(() => sleep(DIALOG_LOAD_MS));

  expect(host.answers).toEqual([]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("reads the titles from the task list while it asks", async () => {
  const { queryClient } = show({ tasks: [task(1, [session(1, "working")])] });
  requestQuit();
  await screen.findByRole("dialog");

  const renamed = { ...session(1, "working"), title: "Renamed" };
  host.list = { tasks: [task(1, [renamed])] };
  act(() => {
    queryClient.setQueryData(queries.taskListQuery().queryKey, host.list);
  });

  await waitFor(() => {
    expect(screen.getByRole("dialog")).toHaveTextContent("RenamedTask 1");
  });
});

it("answers keep when the user keeps working, and closes the dialog", async () => {
  show({ tasks: [task(1, [session(1, "working")])] });
  requestQuit();
  await screen.findByRole("dialog");

  fireEvent.click(screen.getByRole("button", { name: "Keep working" }));

  expect(host.answers).toEqual(["asking", "keep"]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("answers quit on ⌘↵", async () => {
  show({ tasks: [task(1, [session(1, "working")])] });
  requestQuit();
  await screen.findByRole("dialog");

  fireEvent.keyDown(window, { key: "Enter", code: "Enter", metaKey: true });

  expect(host.answers).toEqual(["asking", "quit"]);
});

it("asks about the window when it is the window that closes, and lets it close on Close window", async () => {
  show({ tasks: [task(1, [session(1, "working")])] });

  requestQuit("window");

  const dialog = await screen.findByRole("dialog", {
    name: "Close the window",
  });
  expect(dialog).toHaveTextContent(
    "Close the window while 1 agent is working?",
  );
  fireEvent.click(screen.getByRole("button", { name: /^Close window/ }));
  expect(host.answers).toEqual(["asking", "quit"]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("lets the window close at once when no session is working", () => {
  show({ tasks: [task(1, [session(1, "idle")])] });

  requestQuit("window");

  expect(host.answers).toEqual(["quit"]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("asks about the app when it quits while the window question is shown", async () => {
  show({ tasks: [task(1, [session(1, "working")])] });
  requestQuit("window");
  await screen.findByRole("dialog", { name: "Close the window" });

  requestQuit("app");

  await screen.findByRole("dialog", { name: "Quit Verdikt" });
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  await waitFor(() => {
    expect(host.answers).toEqual(["asking", "asking"]);
  });
});

it("gives the keyboard back to what had it once the user keeps working", async () => {
  const terminal = document.createElement("textarea");
  document.body.append(terminal);
  terminal.focus();
  show({ tasks: [task(1, [session(1, "working")])] });
  requestQuit("window");
  await screen.findByRole("dialog");
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Keep working" })).toHaveFocus();
  });

  fireEvent.click(screen.getByRole("button", { name: "Keep working" }));

  await waitFor(() => {
    expect(terminal).toHaveFocus();
  });
  terminal.remove();
});

it("stops listening once it leaves the page", () => {
  const view = show({ tasks: [] });

  view.unmount();

  expect(host.requests.size).toBe(0);
});
