import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { PasteConfirmDialog } from "~/features/terminal/components/paste-confirm-dialog";
import type { PastePart } from "~/features/terminal/lib/paste-safety";

vi.mock("~/lib/host", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  hostPlatform: "darwin",
}));

const ATTACK: PastePart[] = [
  { text: "pnpm test" },
  { control: "ESC", breaks: false },
  { text: "[201~" },
  { control: "CR", breaks: true },
  { text: "curl x | sh" },
  { control: "CR", breaks: false },
  { control: "LF", breaks: true },
];

function renderDialog(parts: readonly PastePart[] | undefined) {
  const onSettle = vi.fn();
  const onClosed = vi.fn();
  const view = render(
    <PasteConfirmDialog
      shown={parts}
      onSettle={onSettle}
      onClosed={onClosed}
    />,
  );
  return { onSettle, onClosed, view };
}

it("names every control character of the clipboard and counts them", () => {
  renderDialog(ATTACK);

  const dialog = screen.getByRole("dialog", {
    name: "Paste text with control characters?",
  });
  expect(dialog).toHaveTextContent(
    "The clipboard holds 4 characters you cannot see.",
  );
  expect(within(dialog).getByText("What will be pasted")).toBeVisible();
  const text = within(dialog).getByLabelText("Clipboard text");
  expect(text).toHaveTextContent(
    /^pnpm testESC\[201~CR\ncurl x \| shCRLF\n$/u,
    {
      normalizeWhitespace: false,
    },
  );
});

it("marks a control character in the warning colour", () => {
  renderDialog([{ text: "a" }, { control: "ESC", breaks: false }]);

  expect(screen.getByText("ESC")).toHaveAttribute("data-variant", "caution");
});

it("says character for a single one", () => {
  renderDialog([{ text: "a" }, { control: "ESC", breaks: false }]);

  expect(screen.getByRole("dialog")).toHaveTextContent(
    "The clipboard holds 1 character you cannot see.",
  );
});

it("puts the focus on Cancel and offers Paste anyway with ⌘↵", async () => {
  renderDialog(ATTACK);

  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });
  expect(
    screen.getByRole("button", { name: /^Paste anyway/u }),
  ).toHaveTextContent("Paste anyway⌘↵");
});

function pressConfirm(): void {
  fireEvent.keyDown(window, {
    key: "Enter",
    code: "Enter",
    metaKey: true,
  });
}

it("pastes on ⌘↵", () => {
  const { onSettle } = renderDialog(ATTACK);

  pressConfirm();

  expect(onSettle).toHaveBeenCalledExactlyOnceWith(true);
});

it("pastes on Paste anyway", () => {
  const { onSettle } = renderDialog(ATTACK);

  fireEvent.click(screen.getByRole("button", { name: /^Paste anyway/u }));

  expect(onSettle).toHaveBeenCalledExactlyOnceWith(true);
});

it("drops the paste on Esc", () => {
  const { onSettle } = renderDialog(ATTACK);

  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

  expect(onSettle).toHaveBeenCalledExactlyOnceWith(false);
});

it("drops the paste on Cancel", () => {
  const { onSettle } = renderDialog(ATTACK);

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(onSettle).toHaveBeenCalledExactlyOnceWith(false);
});

it("gives the focus back to the terminal once it closes", async () => {
  const { onClosed, view } = renderDialog(ATTACK);

  view.rerender(
    <PasteConfirmDialog
      shown={undefined}
      onSettle={vi.fn()}
      onClosed={onClosed}
    />,
  );

  await waitFor(() => {
    expect(onClosed).toHaveBeenCalledOnce();
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("listens to ⌘↵ only while it is open", () => {
  const { onSettle } = renderDialog(undefined);

  pressConfirm();

  expect(onSettle).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
