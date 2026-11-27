import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { OpenInForm } from "~/features/settings/components/open-in-form";

vi.mock("~/lib/host", () => ({ hostPlatform: "darwin" }));

function renderForm(command: { name: string; command: string } | null) {
  const onSubmit = vi.fn();
  const onCancel = vi.fn();
  render(
    <OpenInForm command={command} onSubmit={onSubmit} onCancel={onCancel} />,
  );
  return { onSubmit, onCancel };
}

it("starts on the name, and keeps Add inactive while a field is empty", () => {
  const { onSubmit } = renderForm(null);
  const add = screen.getByRole("button", { name: /^Add/ });

  expect(screen.getByLabelText("Name")).toHaveFocus();
  expect(add).toHaveAttribute("aria-disabled", "true");
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Lazygit" },
  });
  fireEvent.click(add);
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("Command"), {
    target: { value: "lazygit -p {path}" },
  });
  expect(add).toHaveAttribute("aria-disabled", "false");
  fireEvent.click(add);

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
    name: "Lazygit",
    command: "lazygit -p {path}",
  });
});

it("edits a command from its current name and command, and saves with Enter", () => {
  const { onSubmit } = renderForm({
    name: "tmux window",
    command: "tmux new-window -c {path}",
  });

  expect(screen.getByLabelText("Name")).toHaveValue("tmux window");
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "tmux pane" },
  });
  fireEvent.submit(
    screen.getByRole("form", { name: "Edit the custom command" }),
  );

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
    name: "tmux pane",
    command: "tmux new-window -c {path}",
  });
  expect(screen.getByRole("button", { name: /^Save/ })).toBeVisible();
});

it("cancels with Escape, and marks the key as handled", () => {
  const { onCancel } = renderForm(null);
  const escape = new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true,
  });

  screen.getByLabelText("Command").dispatchEvent(escape);

  expect(onCancel).toHaveBeenCalledOnce();
  expect(escape.defaultPrevented).toBe(true);
});

it("cancels with its Cancel button", () => {
  const { onCancel } = renderForm(null);

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(onCancel).toHaveBeenCalledOnce();
});

it("adds with ⌘↵ once both fields are filled, and shows it in the button", () => {
  const { onSubmit } = renderForm(null);

  fireEvent.keyDown(window, { key: "Enter", code: "Enter", metaKey: true });
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Lazygit" },
  });
  fireEvent.change(screen.getByLabelText("Command"), {
    target: { value: "lazygit -p {path}" },
  });
  fireEvent.keyDown(screen.getByLabelText("Command"), {
    key: "Enter",
    code: "Enter",
    metaKey: true,
  });

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
    name: "Lazygit",
    command: "lazygit -p {path}",
  });
  expect(screen.getByRole("button", { name: /Add/ })).toHaveTextContent(
    "Add⌘↵",
  );
});
