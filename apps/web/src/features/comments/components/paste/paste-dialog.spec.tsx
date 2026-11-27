import type { CommentThread, Session } from "@repo/sdk";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { PasteDialog } from "~/features/comments/components/paste/paste-dialog";
import type { PasteChoice } from "~/features/comments/lib/pastable";
import type { PasteRequest } from "~/hooks/use-paste-request";

vi.mock("~/lib/host", () => ({ hostPlatform: "darwin" }));

const TASK_ID = "0190a4c0-0000-7000-8000-000000000001";
const FIRST_ID = "0190a4c0-0000-7000-9000-000000000001";
const OFF_ID = "0190a4c0-0000-7000-9000-000000000002";
const THIRD_ID = "0190a4c0-0000-7000-9000-000000000003";
const AT = "2026-11-16T10:00:00.000Z";
const calls = {
  paste: vi.fn<(target: { choice: PasteChoice; text: string }) => void>(),
  close: vi.fn<() => void>(),
};

const ONE_TEXT =
  "A comment on docs/plan.md:\n\n> Redis keeps the sessions.\nWhy not Postgres?\n";

const LEA = { id: "0190a4c0-0000-7000-a000-000000000001", name: "Léa Martin" };

function thread(id: number, [exact, body]: [string, string]): CommentThread {
  return {
    id: `0190a4c0-0000-7000-c000-${String(id).padStart(12, "0")}`,
    taskId: TASK_ID,
    path: "docs/plan.md",
    anchor: { unit: "block", exact, prefix: null, suffix: null },
    createdAt: AT,
    resolvedAt: null,
    comments: [
      {
        id: `0190a4c0-0000-7000-b000-${String(id).padStart(12, "0")}`,
        author: LEA,
        body,
        createdAt: AT,
        editedAt: null,
        deleted: false,
      },
    ],
  };
}

const ONE: PasteRequest = {
  taskId: TASK_ID,
  owner: "me",
  path: "docs/plan.md",
  threads: [thread(1, ["Redis keeps the sessions.", "Why not Postgres?"])],
  outdated: new Set(),
  all: false,
};

const ALL: PasteRequest = {
  ...ONE,
  threads: [
    thread(1, ["Redis keeps the sessions.", "Why not Postgres?"]),
    thread(2, ["Deploy on Fridays.", "Never."]),
  ],
  all: true,
};

function session(
  [id, title]: [string, string],
  { state = "on", status = "idle" }: Partial<Session> = {},
): Session {
  return {
    id,
    title,
    status,
    markedUnread: false,
    state,
    lastActiveAt: AT,
    conversationMissing: false,
  };
}

const SESSIONS = [
  session([FIRST_ID, "Fix the login"]),
  session([OFF_ID, "Old idea"], { state: "off" }),
  session([THIRD_ID, "Dark mode"]),
];

beforeEach(() => {
  calls.paste.mockReset();
  calls.close.mockReset();
});

type Opening = {
  request?: PasteRequest;
  sessions?: readonly Session[];
  selectedId?: string | null;
  pending?: boolean;
};

function Harness({
  request,
  sessions,
  selectedId,
  pending,
}: Required<Opening>) {
  const [selected, setSelected] = useState(selectedId);
  return (
    <PasteDialog
      request={request}
      choices={sessions.map((shown) => ({
        session: shown,
        taskId: TASK_ID,
        taskTitle: null,
        pastable: shown.state === "on",
      }))}
      selectedId={selected}
      pending={pending}
      onSelect={setSelected}
      onPaste={calls.paste}
      onClose={calls.close}
    />
  );
}

async function openDialog({
  request = ONE,
  sessions = SESSIONS,
  selectedId = FIRST_ID,
  pending = false,
}: Opening = {}) {
  const rootRoute = createRootRoute({
    component: () => (
      <Harness
        request={request}
        sessions={sessions}
        selectedId={selectedId}
        pending={pending}
      />
    ),
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: "/" }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/tasks/$taskId/sessions/$sessionId",
      }),
    ]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("dialog");
  return { router };
}

function pressConfirm(): void {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        metaKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
}

it("shows the state comments-paste: one thread, its title, its subtitle and its exact text", async () => {
  await openDialog();

  expect(
    screen.getByRole("heading", { name: "Paste to agent" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      "The quote and its comments land in the session's prompt. Nothing is sent: you press Enter yourself.",
    ),
  ).toBeInTheDocument();
  expect(screen.getByText("Paste into")).toBeInTheDocument();
  expect(screen.getByText("What will be pasted")).toBeInTheDocument();
  expect(screen.getByLabelText("Prompt text")).toHaveTextContent(ONE_TEXT, {
    normalizeWhitespace: false,
  });
  expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  expect(screen.getByRole("button", { name: /^Paste/u })).toBeEnabled();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("shows the state comments-paste-all: every thread, counted", async () => {
  await openDialog({ request: ALL, selectedId: THIRD_ID });

  expect(
    screen.getByRole("heading", { name: "Paste all comments to agent" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      "2 open threads land in the session's prompt. Nothing is sent: you press Enter yourself.",
    ),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Prompt text")).toHaveTextContent(
    "2 comments on docs/plan.md:\n\n> Redis keeps the sessions.\nWhy not Postgres?\n\n> Deploy on Fridays.\nNever.\n",
    { normalizeWhitespace: false },
  );
  expect(screen.getByRole("radio", { name: /Dark mode/u })).toBeChecked();
});

it("checks the current session and puts the focus on it", async () => {
  await openDialog();

  const current = screen.getByRole("radio", { name: /Fix the login/u });
  expect(current).toBeChecked();
  expect(current).toHaveFocus();
  expect(
    screen.getByRole("radiogroup", { name: "Session" }),
  ).toBeInTheDocument();
});

it("shows a session that is off as Off and lets the arrows skip it", async () => {
  await openDialog();

  const off = screen.getByRole("radio", { name: /Old idea/u });
  expect(off).toBeDisabled();
  expect(screen.getByText("Off")).toBeInTheDocument();

  fireEvent.keyDown(screen.getByRole("radio", { name: /Fix the login/u }), {
    key: "ArrowDown",
  });

  await waitFor(() => {
    expect(screen.getByRole("radio", { name: /Dark mode/u })).toBeChecked();
  });
  expect(off).not.toBeChecked();
});

it("says there is no session to paste into and keeps Paste off", async () => {
  await openDialog({ sessions: [], selectedId: null });

  expect(screen.getByText("No session to paste into.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Paste/u })).toBeDisabled();

  pressConfirm();

  expect(calls.paste).not.toHaveBeenCalled();
});

it("shows the state comments-paste-permission: the warning, the link to the session, and no paste", async () => {
  const { router } = await openDialog({
    request: ALL,
    sessions: [
      session([FIRST_ID, "Fix the login"], { status: "needs-input" }),
      session([THIRD_ID, "Dark mode"]),
    ],
  });

  expect(screen.getByText("Waiting on a permission")).toBeInTheDocument();
  const alert = screen.getByRole("alert");
  expect(alert).toHaveTextContent(
    "This session is waiting on a permission. Pasting now would type into Claude's permission prompt. Answer it first, or choose another session.",
  );
  expect(screen.getByRole("button", { name: /^Paste/u })).toBeDisabled();
  pressConfirm();
  expect(calls.paste).not.toHaveBeenCalled();

  const go = screen.getByRole("link", { name: "Go to the session" });
  expect(go).toHaveAttribute("href", `/tasks/${TASK_ID}/sessions/${FIRST_ID}`);
  fireEvent.click(go);

  expect(calls.close).toHaveBeenCalledOnce();
  expect(router.state.location.pathname).toBe(
    `/tasks/${TASK_ID}/sessions/${FIRST_ID}`,
  );
});

it("drops the warning once another session is chosen", async () => {
  await openDialog({
    sessions: [
      session([FIRST_ID, "Fix the login"], { status: "needs-input" }),
      session([THIRD_ID, "Dark mode"]),
    ],
  });

  fireEvent.click(screen.getByRole("radio", { name: /Dark mode/u }));

  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Paste/u })).toBeEnabled();
});

it("pastes the previewed text once into the chosen session on a click", async () => {
  await openDialog();

  fireEvent.click(screen.getByRole("button", { name: /^Paste/u }));

  expect(calls.paste).toHaveBeenCalledExactlyOnceWith({
    choice: expect.objectContaining({
      session: expect.objectContaining({ id: FIRST_ID }),
    }),
    text: ONE_TEXT,
  });
});

it("pastes once with ⌘↵ from anywhere in the dialog", async () => {
  await openDialog({ selectedId: THIRD_ID });

  pressConfirm();

  expect(calls.paste).toHaveBeenCalledExactlyOnceWith({
    choice: expect.objectContaining({
      session: expect.objectContaining({ id: THIRD_ID }),
    }),
    text: ONE_TEXT,
  });
});

it("keeps Paste off while a paste is pending", async () => {
  await openDialog({ pending: true });

  expect(screen.getByRole("button", { name: /^Paste/u })).toBeDisabled();
  pressConfirm();
  expect(calls.paste).not.toHaveBeenCalled();
});

it("keeps Paste off when there is no thread to paste", async () => {
  await openDialog({ request: { ...ONE, threads: [] } });

  expect(screen.getByRole("button", { name: /^Paste/u })).toBeDisabled();
});

it("closes on Cancel", async () => {
  await openDialog();

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(calls.close).toHaveBeenCalledOnce();
  expect(calls.paste).not.toHaveBeenCalled();
});

it("closes on its Close button, like the mockup's dialog", async () => {
  await openDialog();

  fireEvent.click(screen.getByRole("button", { name: "Close" }));

  expect(calls.close).toHaveBeenCalledOnce();
  expect(calls.paste).not.toHaveBeenCalled();
});

it("stays open on its Close button while a paste is pending", async () => {
  await openDialog({ pending: true });

  fireEvent.click(screen.getByRole("button", { name: "Close" }));

  expect(calls.close).not.toHaveBeenCalled();
});

it("closes on Escape", async () => {
  await openDialog();

  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

  expect(calls.close).toHaveBeenCalledOnce();
});
