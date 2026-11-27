import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";

import {
  QuitConfirmDialog,
  type WorkingSession,
} from "~/features/session-status/components/quit-confirm-dialog";

vi.mock("~/lib/host", () => ({ hostPlatform: "darwin" }));

function working(count: number): WorkingSession[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `0190a4c0-0000-7000-9000-00000000000${String(index)}`,
    title: `Session ${String(index + 1)}`,
    taskTitle: `Task ${String(index + 1)}`,
  }));
}

function open(
  sessions: readonly WorkingSession[],
  subject: "app" | "window" = "app",
) {
  const onShown = vi.fn();
  const onKeep = vi.fn();
  const onQuit = vi.fn();
  render(
    <QuitConfirmDialog
      subject={subject}
      sessions={sessions}
      onShown={onShown}
      onKeep={onKeep}
      onQuit={onQuit}
    />,
  );
  return {
    onShown,
    onKeep,
    onQuit,
    dialog: screen.getByRole("dialog", {
      name: subject === "app" ? "Quit Verdikt" : "Close the window",
    }),
  };
}

it("asks about the one agent working, says its conversation is kept, and starts on Keep working", async () => {
  const { dialog } = open(working(1));

  expect(dialog).toHaveTextContent("Quit while 1 agent is working?");
  expect(dialog).toHaveTextContent(
    "Quitting stops them in the middle of their turn. Their conversations are kept, and each session resumes where it was when you reopen it.",
  );
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Keep working" })).toHaveFocus();
  });
  expect(
    screen.queryByRole("button", { name: "Close" }),
  ).not.toBeInTheDocument();
});

it("lists each working session with its task, five at most, under a count of them all", () => {
  const { dialog } = open(working(7));

  expect(dialog).toHaveTextContent("Quit while 7 agents are working?");
  const list = screen.getByRole("list", { name: "Working sessions" });
  const lines = within(list).getAllByRole("listitem");
  expect(lines).toHaveLength(5);
  expect(lines[0]).toHaveTextContent("Session 1Task 1");
  expect(
    within(lines[0] as HTMLElement).getByRole("img", { name: "Working" }),
  ).toBeInTheDocument();
});

it("says once that it is shown", () => {
  const { onShown } = open(working(1));

  expect(onShown).toHaveBeenCalledTimes(1);
});

it("keeps working on its button and on Escape", () => {
  const { onKeep, onQuit } = open(working(2));

  fireEvent.click(screen.getByRole("button", { name: "Keep working" }));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

  expect(onKeep).toHaveBeenCalledTimes(2);
  expect(onQuit).not.toHaveBeenCalled();
});

it("quits on its button and on ⌘↵", () => {
  const { onKeep, onQuit } = open(working(2));

  fireEvent.click(screen.getByRole("button", { name: /^Quit/ }));
  fireEvent.keyDown(window, { key: "Enter", code: "Enter", metaKey: true });

  expect(onQuit).toHaveBeenCalledTimes(2);
  expect(onKeep).not.toHaveBeenCalled();
});

it("asks about closing the window, says what it stops and keeps, and closes on Close window and on ⌘↵", async () => {
  const { dialog, onKeep, onQuit } = open(working(2), "window");

  expect(dialog).toHaveTextContent(
    "Close the window while 2 agents are working?",
  );
  expect(dialog).toHaveTextContent(
    "Closing the window stops them in the middle of their turn. Their conversations are kept, and each session resumes where it was when you reopen it.",
  );
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Keep working" })).toHaveFocus();
  });
  expect(
    screen.queryByRole("button", { name: /^Quit/ }),
  ).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /^Close window/ }));
  fireEvent.keyDown(window, { key: "Enter", code: "Enter", metaKey: true });

  expect(onQuit).toHaveBeenCalledTimes(2);
  expect(onKeep).not.toHaveBeenCalled();
});

it("asks about the one agent working when the window closes", () => {
  const { dialog } = open(working(1), "window");

  expect(dialog).toHaveTextContent(
    "Close the window while 1 agent is working?",
  );
});
