import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { TooltipProvider } from "~/components/ui/tooltip";
import { FullPageButton } from "~/features/reader/components/tabs/full-page-button";

vi.mock("~/lib/host", () => ({ hostPlatform: "darwin" }));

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

function button(full: boolean) {
  const onToggle = vi.fn<() => void>();
  render(
    <TooltipProvider>
      <FullPageButton full={full} onToggle={onToggle} />
    </TooltipProvider>,
  );
  return {
    onToggle,
    button: screen.getByRole("button", { name: "Full page" }),
  };
}

it("opens the full page, named with its shortcut", async () => {
  const { onToggle, button: full } = button(false);

  expect(full).toHaveAttribute("aria-pressed", "false");
  act(() => {
    full.focus();
  });
  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    /^Full page⌘⇧↵$/,
  );
  fireEvent.click(full);

  expect(onToggle).toHaveBeenCalledOnce();
});

it("goes back to the panel, pressed, named with Esc", async () => {
  const { onToggle, button: full } = button(true);

  expect(full).toHaveAttribute("aria-pressed", "true");
  act(() => {
    full.focus();
  });
  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    /^Back to the panelEsc$/,
  );
  fireEvent.click(full);

  expect(onToggle).toHaveBeenCalledOnce();
});
