import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";

import { TooltipProvider } from "~/components/ui/tooltip";
import { CommentsButton } from "~/features/reader/components/header/comments-button";

function Controlled({
  count,
  onHost,
}: {
  count: number;
  onHost: (host: HTMLElement | null) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <CommentsButton
      count={count}
      open={open}
      onOpenChange={setOpen}
      onHost={onHost}
    />
  );
}

function button(count: number) {
  const onHost = vi.fn<(host: HTMLElement | null) => void>();
  render(
    <TooltipProvider>
      <Controlled count={count} onHost={onHost} />
    </TooltipProvider>,
  );
  return onHost;
}

it("names the open threads and shows their count", () => {
  button(3);

  expect(
    screen.getByRole("button", { name: "Comments, 3 open" }),
  ).toHaveTextContent("3");
});

it("shows no number when no thread is open", () => {
  button(0);

  expect(
    screen.getByRole("button", { name: "Comments, 0 open" }),
  ).toHaveTextContent("");
});

it("publishes the popover as host only while open, without taking the focus", () => {
  const onHost = button(2);
  const trigger = screen.getByRole("button", { name: "Comments, 2 open" });
  expect(onHost).not.toHaveBeenCalledWith(expect.any(HTMLElement));

  trigger.focus();
  fireEvent.click(trigger);

  const menu = screen.getByRole("dialog", { name: "Comments" });
  expect(onHost).toHaveBeenLastCalledWith(menu);
  expect(menu).toHaveAttribute("data-comment-host");
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "true");
});
