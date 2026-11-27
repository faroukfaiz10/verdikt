import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";

import { ConfirmDialog } from "~/components/confirm-dialog";
import { Button } from "~/components/ui/button";

vi.mock("~/lib/host", () => ({ hostPlatform: "darwin" }));

type Handlers = {
  onClose: () => void;
  onConfirm: () => void;
  moveOn: () => void;
};

function Screen({ onClose, onConfirm, moveOn }: Handlers) {
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  return (
    <>
      <Button
        onClick={(event) => {
          setOpener(event.currentTarget);
        }}
      >
        Sign out
      </Button>
      <Button>Elsewhere</Button>
      {opener !== null && (
        <ConfirmDialog
          title="Sign out of Mac mini (office)?"
          description="Its work stays on it."
          confirmLabel="Sign out"
          focus={{ opener, moveOn }}
          onClose={() => {
            setOpener(null);
            onClose();
          }}
          onConfirm={onConfirm}
        />
      )}
    </>
  );
}

function elsewhere(): HTMLElement {
  return screen.getByRole("button", { name: "Elsewhere" });
}

function openDialog() {
  const handlers = {
    onClose: vi.fn(),
    onConfirm: vi.fn(),
    moveOn: vi.fn(() => {
      elsewhere().focus();
    }),
  };
  render(<Screen {...handlers} />);
  const opener = screen.getByRole("button", { name: "Sign out" });
  fireEvent.click(opener);
  const dialog = screen.getByRole("dialog", {
    name: "Sign out of Mac mini (office)?",
  });
  return { ...handlers, opener, dialog };
}

async function expectClosed(): Promise<void> {
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
}

it("asks the question, says what happens, and starts on Cancel with no close button", async () => {
  const { dialog } = openDialog();

  expect(dialog).toHaveTextContent("Its work stays on it.");
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });
  expect(screen.getByRole("button", { name: /^Sign out/ })).toHaveAttribute(
    "data-variant",
    "destructive",
  );
  expect(
    within(screen.getByRole("button", { name: /^Sign out/ })).getByText("⌘"),
  ).toHaveAttribute("data-tone", "on-destructive");
  expect(
    screen.queryByRole("button", { name: "Close" }),
  ).not.toBeInTheDocument();
});

it.each([
  [
    "Cancel",
    () => {
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    },
  ],
  [
    "Escape",
    () => {
      fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    },
  ],
])("does nothing on %s and gives the focus back", async (_way, leave) => {
  const { onConfirm, moveOn, opener } = openDialog();

  leave();

  await expectClosed();
  await waitFor(() => {
    expect(opener).toHaveFocus();
  });
  expect(onConfirm).not.toHaveBeenCalled();
  expect(moveOn).not.toHaveBeenCalled();
});

it.each([
  [
    "a click",
    () => {
      fireEvent.click(screen.getByRole("button", { name: /^Sign out/ }));
    },
  ],
  [
    "⌘↵",
    () => {
      fireEvent.keyDown(window, { key: "Enter", code: "Enter", metaKey: true });
    },
  ],
])(
  "closes, then confirms on %s, and moves the focus on",
  async (_way, confirm) => {
    const { onClose, onConfirm, moveOn } = openDialog();

    confirm();

    await expectClosed();
    expect(onClose).toHaveBeenCalledOnce();
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onClose.mock.invocationCallOrder[0]).toBeLessThan(
      onConfirm.mock.invocationCallOrder[0] ?? 0,
    );
    await waitFor(() => {
      expect(elsewhere()).toHaveFocus();
    });
    expect(moveOn).toHaveBeenCalledOnce();
  },
);
