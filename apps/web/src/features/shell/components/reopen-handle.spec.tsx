import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { TooltipProvider } from "~/components/ui/tooltip";
import { ReopenHandle } from "~/features/shell/components/reopen-handle";

vi.mock("~/lib/host", () => ({ hostPlatform: "darwin" }));

class NoResizeObserver {
  observe(): void {
    return;
  }
  unobserve(): void {
    return;
  }
  disconnect(): void {
    return;
  }
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoResizeObserver);
  return () => {
    vi.unstubAllGlobals();
  };
});

it("shows the sidebar back from the left edge", () => {
  const onOpen = vi.fn();
  render(
    <TooltipProvider>
      <ReopenHandle side="sidebar" onOpen={onOpen} />
    </TooltipProvider>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Show sidebar" }));

  expect(onOpen).toHaveBeenCalledOnce();
});

it("shows the right panel back from the right edge", () => {
  const onOpen = vi.fn();
  render(
    <TooltipProvider>
      <ReopenHandle side="right" onOpen={onOpen} />
    </TooltipProvider>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Show right panel" }));

  expect(onOpen).toHaveBeenCalledOnce();
});

it("names the shortcut that shows each panel back in its tooltip", async () => {
  render(
    <TooltipProvider>
      <ReopenHandle side="right" onOpen={vi.fn()} />
    </TooltipProvider>,
  );

  act(() => {
    screen.getByRole("button", { name: "Show right panel" }).focus();
  });

  const tooltip = await screen.findByRole("tooltip");
  expect(tooltip).toHaveTextContent(/^Show right panel⌥⌘B$/);
});
