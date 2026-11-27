import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { TooltipProvider } from "~/components/ui/tooltip";
import { CommentColumnButton } from "~/features/reader/components/header/comment-column-button";

class NoResizeObserver {
  public observe(): void {}

  public unobserve(): void {}

  public disconnect(): void {}
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoResizeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function columnButton(pressed: boolean) {
  const onToggle = vi.fn<() => void>();
  render(
    <TooltipProvider>
      <CommentColumnButton pressed={pressed} onToggle={onToggle} />
    </TooltipProvider>,
  );
  return {
    onToggle,
    button: screen.getByRole("button", { name: "Comment column" }),
  };
}

it("offers to show the comments in a column", async () => {
  const { onToggle, button } = columnButton(false);

  expect(button).toHaveAttribute("aria-pressed", "false");
  act(() => {
    button.focus();
  });
  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    /^Show comments in a column$/,
  );
  fireEvent.click(button);

  expect(onToggle).toHaveBeenCalledOnce();
});

it("offers to show them back on the document, pressed", async () => {
  const { onToggle, button } = columnButton(true);

  expect(button).toHaveAttribute("aria-pressed", "true");
  act(() => {
    button.focus();
  });
  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    /^Show comments on the document$/,
  );
  fireEvent.click(button);

  expect(onToggle).toHaveBeenCalledOnce();
});
